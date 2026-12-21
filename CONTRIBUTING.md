# Add one task to Agent Atlas

Start with a task someone can complete and verify. Keep a skill usable on its own.

1. Pick a unique lowercase kebab-case ID. Put the [Agent Skills](https://agentskills.io/specification) entry in `skills/<id>/SKILL.md` and its Node.js CLI in `skills/<id>/scripts/<id>.mjs`. Include --help. Avoid dependencies on other folders at runtime.
2. Write a short bilingual guide in `docs/<id>.md`. Show a working input, expected outcome, permissions, data recipients, failure modes and sources.
3. Add the entry to `catalog.json` following read-x. Include English and Chinese keywords, an example argv array, runtime, output formats, access and limits. Link the entry from README.md and llms.txt. The CLI discovers tools from the catalog.
4. Add synthetic fixtures in test/. Test success, unavailable content, malformed input and absence of unintended side effects. Keep real user data, credentials and copied posts out of the repository.
5. Run `scripts/lint-agent` and inspect `npm pack --dry-run`. Test the packed CLI and the standalone skill from a clean directory. Document any network calls or writes separately.

The first release supports Node.js CLIs with portable skill folders. Propose a schema change before adding a different runtime.
