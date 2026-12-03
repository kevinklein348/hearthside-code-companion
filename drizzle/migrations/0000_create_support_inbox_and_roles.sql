CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING ((select auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE TABLE public.support_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question text NOT NULL,
  contact text,
  conversation_history jsonb NOT NULL DEFAULT '[]'::jsonb,
  language text NOT NULL DEFAULT 'de' CHECK (language IN ('de', 'en')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

GRANT INSERT ON public.support_requests TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.support_requests TO authenticated;
GRANT ALL ON public.support_requests TO service_role;

ALTER TABLE public.support_requests ENABLE ROW LEVEL SECURITY;

CREATE INDEX support_requests_status_created_at_idx
  ON public.support_requests (status, created_at DESC);

CREATE POLICY "Anyone can submit open support requests"
ON public.support_requests
FOR INSERT
TO anon, authenticated
WITH CHECK (
  char_length(trim(question)) > 0
  AND char_length(question) <= 2000
  AND (contact IS NULL OR char_length(contact) <= 200)
  AND status = 'open'
  AND resolved_at IS NULL
);

CREATE POLICY "Admins can select support requests"
ON public.support_requests
FOR SELECT
TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE POLICY "Admins can update support requests"
ON public.support_requests
FOR UPDATE
TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')))
WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));

CREATE POLICY "Admins can delete support requests"
ON public.support_requests
FOR DELETE
TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')));