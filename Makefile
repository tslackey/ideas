.PHONY: help serve

help:
	@echo "Targets:"
	@echo "  serve  Local preview at http://localhost:8080"
	@echo "  help   Show this list"

serve:
	python3 -m http.server 8080
