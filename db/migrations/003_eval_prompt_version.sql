-- Keep eval answers of each simulation prompt version side by side (sim-v1, sim-v2...). Safe to run twice.
ALTER TABLE eval_answers ADD COLUMN IF NOT EXISTS prompt_version TEXT NOT NULL DEFAULT 'sim-v1';
ALTER TABLE eval_answers DROP CONSTRAINT IF EXISTS eval_answers_question_id_source_run_no_key;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'eval_answers_q_src_run_ver_key') THEN
    ALTER TABLE eval_answers ADD CONSTRAINT eval_answers_q_src_run_ver_key UNIQUE (question_id, source, run_no, prompt_version);
  END IF;
END $$;
