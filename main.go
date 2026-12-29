package main

import (
	"bytes"
	_ "embed"
	"log"
	"net/http"
	"os"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/starfederation/datastar-go/datastar"
)

//go:embed datastar.js
var js []byte

//go:embed type.css
var fonts []byte

//go:embed style.css
var css []byte

//go:embed app.js
var app []byte

//go:embed analysis.js
var analysis []byte

func routes() http.Handler {
	r := chi.NewRouter()
	r.Get("/datastar.js", asset("text/javascript", js))
	r.Get("/app.js", asset("text/javascript", append(append([]byte{}, analysis...), app...)))
	r.Get("/style.css", asset("text/css", bytes.Join([][]byte{fonts, css}, nil)))
	r.Get("/", func(w http.ResponseWriter, r *http.Request) { render(w, r, sample) })
	r.Post("/", func(w http.ResponseWriter, r *http.Request) {
		r.Body = http.MaxBytesReader(w, r.Body, 4096)
		if r.ParseForm() != nil {
			http.Error(w, "Invalid form", 400)
			return
		}
		f := r.PostForm.Get
		in := Input{f("current"), f("proposed"), f("rate"), f("expected"), f("visitors")}
		if r.Header.Get("X-Studio-Partial") == "answer" {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store")
			if err := answer(calculate(in)).Render(r.Context(), w); err != nil {
				log.Print(err)
			}
			return
		}
		render(w, r, in)
	})
	r.Post("/preview", func(w http.ResponseWriter, r *http.Request) {
		r.Body = http.MaxBytesReader(w, r.Body, 4096)
		var in Input
		if datastar.ReadSignals(r, &in) != nil {
			http.Error(w, "Invalid inputs", 400)
			return
		}
		var buf bytes.Buffer
		if err := answer(calculate(in)).Render(r.Context(), &buf); err != nil {
			http.Error(w, "Cannot render", 500)
			return
		}
		if err := datastar.NewSSE(w, r).PatchElements(buf.String()); err != nil {
			log.Print(err)
		}
	})
	return r
}
func render(w http.ResponseWriter, r *http.Request, i Input) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	if err := page(i).Render(r.Context(), w); err != nil {
		log.Print(err)
	}
}
func asset(kind string, b []byte) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", kind+"; charset=utf-8")
		_, _ = w.Write(b)
	}
}
func main() {
	addr := os.Getenv("ADDR")
	if addr == "" {
		addr = "127.0.0.1:8080"
	}
	srv := http.Server{Addr: addr, Handler: routes(), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 15 * time.Second, IdleTimeout: 60 * time.Second}
	log.Fatal(srv.ListenAndServe())
}
