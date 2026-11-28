.PHONY: check pack

check:
	glib-compile-schemas --strict --dry-run schemas
	@set -e; for file in extension.js prefs.js core/*.js core/render/*.js modules/*.js tests/*.js; do \
		node --input-type=module --check < "$$file"; \
	done
	gjs -m tests/lifecycle.js

pack:
	mkdir -p dist
	gnome-extensions pack --force --out-dir=dist \
		--extra-source=core --extra-source=modules --extra-source=LICENSE \
		--extra-source=THIRD_PARTY.md .
