# Drafting agent evaluation suite

Put 10 to 15 reference discharge instructions in `samples/`, each with a
hand-built expected structure. Samples must be self-written or openly
licensed, never copied from copyrighted handouts, and never contain real
patient data.

Targets (from the spec): 100% schema-valid output, 95%+ recall of warning
signs and care steps, 0 uncited content in safety fields, grade 6 to 8
reading level.

TODO: write the harness as pytest tests so it runs in CI.
