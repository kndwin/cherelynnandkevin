ALTER TABLE guests ADD COLUMN IF NOT EXISTS projected_rsvp text NOT NULL DEFAULT ''
  CONSTRAINT guests_projected_rsvp_check CHECK (projected_rsvp IN ('', 'Yes', 'No'));
