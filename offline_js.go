//go:build js && wasm

package main

import (
	"bytes"
	"context"
	"net/url"
	"syscall/js"
)

func main() {
	studio := js.Global().Get("Object").New()
	studio.Set("price", js.FuncOf(func(_ js.Value, args []js.Value) any {
		data, err := url.ParseQuery(args[0].String())
		if err != nil {
			return ""
		}
		f := data.Get
		out := calculate(Input{f("current"), f("proposed"), f("rate"), f("expected"), f("visitors")})
		var buf bytes.Buffer
		if err := answer(out).Render(context.Background(), &buf); err != nil {
			return ""
		}
		return buf.String()
	}))
	js.Global().Set("studio", studio)
	select {}
}
