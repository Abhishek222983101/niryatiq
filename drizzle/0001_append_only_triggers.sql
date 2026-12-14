-- Append-only tables (DATA-MODEL §1): the audit trail, fact history, approvals and call transcript can be INSERTed, never changed.
-- The reset path (demo reset, tests) sets `nq.allow_reset = 'on'` for one transaction: `SET LOCAL nq.allow_reset = 'on'`.
CREATE OR REPLACE FUNCTION nq_forbid_mutation() RETURNS trigger AS $$
BEGIN
  IF current_setting('nq.allow_reset', true) = 'on' THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'table % is append-only (% not allowed)', TG_TABLE_NAME, TG_OP USING ERRCODE = 'integrity_constraint_violation';
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER audit_events_append_only BEFORE UPDATE OR DELETE ON audit_events FOR EACH ROW EXECUTE FUNCTION nq_forbid_mutation();--> statement-breakpoint
CREATE TRIGGER fact_versions_append_only BEFORE UPDATE OR DELETE ON fact_versions FOR EACH ROW EXECUTE FUNCTION nq_forbid_mutation();--> statement-breakpoint
CREATE TRIGGER approvals_append_only BEFORE UPDATE OR DELETE ON approvals FOR EACH ROW EXECUTE FUNCTION nq_forbid_mutation();--> statement-breakpoint
CREATE TRIGGER call_events_append_only BEFORE UPDATE OR DELETE ON call_events FOR EACH ROW EXECUTE FUNCTION nq_forbid_mutation();--> statement-breakpoint
CREATE TRIGGER audit_events_no_truncate BEFORE TRUNCATE ON audit_events FOR EACH STATEMENT EXECUTE FUNCTION nq_forbid_mutation();--> statement-breakpoint
CREATE TRIGGER fact_versions_no_truncate BEFORE TRUNCATE ON fact_versions FOR EACH STATEMENT EXECUTE FUNCTION nq_forbid_mutation();--> statement-breakpoint
CREATE TRIGGER approvals_no_truncate BEFORE TRUNCATE ON approvals FOR EACH STATEMENT EXECUTE FUNCTION nq_forbid_mutation();--> statement-breakpoint
CREATE TRIGGER call_events_no_truncate BEFORE TRUNCATE ON call_events FOR EACH STATEMENT EXECUTE FUNCTION nq_forbid_mutation();
