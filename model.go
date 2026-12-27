package main

import (
	"fmt"
	"math/bits"
	"regexp"
	"strconv"
	"strings"
)

type Input struct{ Current, Proposed, Rate, Expected, Visitors string }

var sample = Input{"20", "25", "5", "4.5", "1000"}

type level struct{ Price, Rate, Count, Value string }
type Result struct {
	Options                                                                       [5]level
	Error, Threshold, Note, Before, After, Change, Width, NewWidth                string
	CurrentPrice, ProposedPrice, CurrentSignups, ProposedSignups, RequiredSignups string
	Buffer, Direction                                                             string
	Possible, Forecast                                                            bool
}

// Rates use ten-thousandths of one percent. A complete signup is one million units.
const scale uint64 = 1_000_000

var decimal = regexp.MustCompile("^[0-9]+([.][0-9]{1,4})?$")
var traffic = regexp.MustCompile("^(?:[0-9]+|[1-9][0-9]{0,2}(?:,[0-9]{3})+)$")

func fixed(s string, places int, limit uint64) (uint64, bool) {
	s = strings.ReplaceAll(strings.TrimSpace(s), ",", ".")
	whole, fraction, _ := strings.Cut(s, ".")
	if !decimal.MatchString(s) || len(fraction) > places {
		return 0, false
	}
	n, err := strconv.ParseUint(whole+fraction+strings.Repeat("0", places-len(fraction)), 10, 64)
	return n, err == nil && n <= limit
}

func visitors(s string) (uint64, bool) {
	s = strings.TrimSpace(s)
	if !traffic.MatchString(s) {
		return 0, false
	}
	n, err := strconv.ParseUint(strings.ReplaceAll(s, ",", ""), 10, 64)
	return n, err == nil && n > 0 && n <= 10_000_000
}

func grouped(n uint64) string {
	s := strconv.FormatUint(n, 10)
	for i := len(s) - 3; i > 0; i -= 3 {
		s = s[:i] + "," + s[i:]
	}
	return s
}
func money(cents uint64) string { return fmt.Sprintf("$%s.%02d", grouped(cents/100), cents%100) }
func fraction(n, divisor uint64, places int) string {
	s := grouped(n / divisor)
	if rem := n % divisor; rem != 0 {
		s += "." + strings.TrimRight(fmt.Sprintf("%0*d", places, rem), "0")
	}
	return s
}
func rateText(n uint64) string { return fraction(n, 10_000, 4) }

// The largest price × rate × traffic product is 10^21. The numerator needs
// two words, but both the quotient (at most 10^15) and remainder fit in one.
func productRatio(a, b, d uint64) (uint64, uint64) {
	hi, lo := bits.Mul64(a, b)
	return bits.Div64(hi, lo, d)
}
func rounded(a, b, d uint64) uint64 {
	q, rem := productRatio(a, b, d)
	if rem*2 >= d {
		q++
	}
	return q
}
func expectedCount(units uint64) string {
	// Never round a near miss up to an apparently sufficient whole signup.
	roundedCount := rounded(units, 100, scale)
	if roundedCount%100 == 0 && units%scale != 0 {
		return fraction(units, scale, 6)
	}
	return fraction(roundedCount, 100, 2)
}
func countText(n uint64) string {
	if n == 1 {
		return "1 signup"
	}
	return grouped(n) + " signups"
}
func marginNote(whole, needed, visits uint64) string {
	switch {
	case needed > visits:
		return "Matching revenue takes " + countText(needed) + " from only " + grouped(visits) + " visits."
	case needed == 0:
		return "Current revenue is zero. One paid signup puts you ahead."
	case whole > needed:
		return "You can lose " + countText(whole-needed) + " from the forecast and still match current revenue."
	case whole < needed:
		return "After " + grouped(whole) + " whole signups, you still need " + countText(needed-whole) + " to match current revenue."
	default:
		return "You need every whole signup in the forecast to match current revenue."
	}
}

// Every alternative is evaluated against the original plan.
// Keep as an array so a result is still comparable and needs no shared state.
func calculate(i Input) Result {
	out := evaluate(i)
	if out.Error != "" || !out.Forecast {
		return out
	}
	base, _ := fixed(i.Proposed, 2, 100_000_000)
	var last uint64
	for idx, pct := range []uint64{80, 90, 100, 110, 120} {
		price := rounded(base, pct, 100)
		if price == 0 || price == last || price > 100_000_000 {
			continue
		}
		last = price
		alt := i
		alt.Proposed = fmt.Sprintf("%d.%02d", price/100, price%100)
		r := evaluate(alt)
		count := r.RequiredSignups
		if !r.Possible {
			count = "Unreachable"
		}
		out.Options[idx] = level{r.ProposedPrice, r.Threshold, count, alt.Proposed}
	}
	return out
}
func evaluate(i Input) Result {
	a, ok := fixed(i.Current, 2, 100_000_000)
	if !ok || a == 0 {
		return Result{Error: "Enter a current price from $0.01 to $1,000,000."}
	}
	b, ok := fixed(i.Proposed, 2, 100_000_000)
	if !ok || b == 0 {
		return Result{Error: "Enter a proposed price from $0.01 to $1,000,000."}
	}
	r, ok := fixed(i.Rate, 4, scale)
	if !ok {
		return Result{Error: "Current conversion must be between 0% and 100%."}
	}
	numerator := a * r
	out := Result{CurrentPrice: money(a), ProposedPrice: money(b), Possible: numerator <= b*scale, Threshold: rateText(rounded(numerator, 1, b)) + "%"}
	if numerator > 0 && numerator < b {
		out.Threshold = "<0.0001%"
	}
	distance := (max(a, b) - min(a, b)) * r
	delta := rounded(distance, 1, b)
	units := " percentage points"
	if delta == 10_000 {
		units = " percentage point"
	}
	switch {
	case !out.Possible:
		out.Threshold = "Over 100%"
		out.Note = "Even if every visitor subscribes, this price cannot match current revenue."
	case r == 0:
		out.Note = "Any new subscriber would beat the current zero baseline."
	case a == b:
		out.Note = "At the same price, conversion must hold steady."
	case distance < b:
		out.Note = "The required change is below 0.0001 percentage points."
	case b > a:
		out.Note = "Conversion can fall by " + rateText(delta) + units + " without losing new monthly revenue."
	default:
		out.Note = "Conversion needs to rise by " + rateText(delta) + units + " to match new monthly revenue."
	}
	if strings.TrimSpace(i.Expected) == "" {
		return out
	}
	e, ok := fixed(i.Expected, 4, scale)
	if !ok {
		return Result{Error: "Expected conversion must be between 0% and 100%, or blank."}
	}
	v, ok := visitors(i.Visitors)
	if !ok {
		return Result{Error: "Enter 1 to 10,000,000 monthly visitors as a whole number."}
	}

	// Compute the minimum count from unrounded revenue. A fractional cent
	// still requires the next signup. Round only the displayed dollar amounts.
	needed, rem := productRatio(numerator, v, b*scale)
	if rem != 0 {
		needed++
	}
	out.Forecast = true
	out.CurrentSignups = expectedCount(v * r)
	out.ProposedSignups = expectedCount(v * e)
	out.RequiredSignups = grouped(needed)
	out.Buffer = marginNote(v*e/scale, needed, v)

	x, y := rounded(numerator, v, scale), rounded(b*e, v, scale)
	out.Before, out.After = money(x), money(y)
	high := max(x, y, 1)
	out.Width, out.NewWidth = rateText(rounded(x, scale, high)), rateText(rounded(y, scale, high))
	out.Change, out.Direction = "No change", "even"
	if y > x {
		out.Change, out.Direction = money(y-x)+" more", "gain"
	}
	if y < x {
		out.Change, out.Direction = money(x-y)+" less", "loss"
	}
	return out
}
