CREATE TABLE public.legal_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  regulation text NOT NULL,
  jurisdiction text NOT NULL DEFAULT '',
  is_sample boolean NOT NULL DEFAULT false,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.legal_documents TO service_role;
ALTER TABLE public.legal_documents ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.legal_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.legal_documents(id) ON DELETE CASCADE,
  section text NOT NULL,
  text text NOT NULL,
  position int NOT NULL DEFAULT 0,
  embedding jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX legal_sections_document_id_idx ON public.legal_sections(document_id, position);
GRANT ALL ON public.legal_sections TO service_role;
ALTER TABLE public.legal_sections ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.analyses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_name text NOT NULL,
  input jsonb NOT NULL,
  result jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'running',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX analyses_created_at_idx ON public.analyses(created_at desc);
GRANT ALL ON public.analyses TO service_role;
ALTER TABLE public.analyses ENABLE ROW LEVEL SECURITY;