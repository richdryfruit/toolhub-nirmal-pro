
CREATE TABLE public.staff_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  base_salary numeric NOT NULL DEFAULT 0,
  firm text NOT NULL CHECK (firm IN ('Nirmal Enterprises','Techno Electrical Trading Engineers','Both')),
  joined_date date NOT NULL DEFAULT CURRENT_DATE,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.staff_members TO anon, authenticated;
GRANT ALL ON public.staff_members TO service_role;
ALTER TABLE public.staff_members DISABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.enforce_staff_limit()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF (SELECT count(*) FROM public.staff_members WHERE is_active = true) >= 50 THEN
    RAISE EXCEPTION 'Maximum 50 staff members reached';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER staff_members_limit BEFORE INSERT ON public.staff_members
FOR EACH ROW EXECUTE FUNCTION public.enforce_staff_limit();

CREATE TABLE public.staff_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES public.staff_members(id) ON DELETE CASCADE,
  date date NOT NULL,
  firm text NOT NULL CHECK (firm IN ('Nirmal','Techno')),
  status text NOT NULL CHECK (status IN ('Present','Absent','Half Day')),
  marked_at timestamptz NOT NULL DEFAULT now(),
  marked_by text NOT NULL DEFAULT 'boss',
  UNIQUE(staff_id, date, firm)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.staff_attendance TO anon, authenticated;
GRANT ALL ON public.staff_attendance TO service_role;
ALTER TABLE public.staff_attendance DISABLE ROW LEVEL SECURITY;
CREATE INDEX idx_staff_attendance_staff_date ON public.staff_attendance(staff_id, date);

CREATE TABLE public.staff_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES public.staff_members(id) ON DELETE CASCADE,
  date date NOT NULL DEFAULT CURRENT_DATE,
  type text NOT NULL CHECK (type IN ('Salary','Advance','Loan','Loan Repayment','Deduction','Bonus')),
  amount numeric NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.staff_transactions TO anon, authenticated;
GRANT ALL ON public.staff_transactions TO service_role;
ALTER TABLE public.staff_transactions DISABLE ROW LEVEL SECURITY;
CREATE INDEX idx_staff_transactions_staff ON public.staff_transactions(staff_id, date DESC);

CREATE TABLE public.staff_misdemeanors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES public.staff_members(id) ON DELETE CASCADE,
  date date NOT NULL DEFAULT CURRENT_DATE,
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.staff_misdemeanors TO anon, authenticated;
GRANT ALL ON public.staff_misdemeanors TO service_role;
ALTER TABLE public.staff_misdemeanors DISABLE ROW LEVEL SECURITY;
CREATE INDEX idx_staff_misdemeanors_staff ON public.staff_misdemeanors(staff_id, date DESC);
