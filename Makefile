.RECIPEPREFIX := >
.PHONY: prepare test build
prepare:
>curl -fsSL https://raw.githubusercontent.com/starfederation/datastar/v1.0.0-RC.6/bundles/datastar.js -o datastar.js
>go run github.com/a-h/templ/cmd/templ@v0.3.960 generate
>go mod tidy

test: prepare
>go test ./...

build: test
>go build -o price-simulator .
