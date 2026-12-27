package main

import (
	"strings"
	"testing"
)

func TestDecisionSummary(t *testing.T) {
	r := calculate(sample)
	if !r.Forecast || !r.Possible || r.Threshold != "4%" || r.CurrentPrice != "$20.00" || r.ProposedPrice != "$25.00" ||
		r.CurrentSignups != "50" || r.ProposedSignups != "45" || r.RequiredSignups != "40" ||
		r.Before != "$1,000.00" || r.After != "$1,125.00" || r.Change != "$125.00 more" || r.Direction != "gain" ||
		!strings.Contains(r.Buffer, "lose 5 signups") {
		t.Fatalf("sample: %+v", r)
	}
	i := sample
	i.Expected = ""
	i.Visitors = ""
	if r := calculate(i); r.Forecast || r.Threshold != "4%" || r.Error != "" || r.Buffer != "" || r.Direction != "" {
		t.Errorf("threshold only: %+v", r)
	}
}

func TestTrafficGrouping(t *testing.T) {
	for _, n := range []string{"1000", "1,000", " 1,000 "} {
		i := sample
		i.Visitors = n
		if r := calculate(i); r != calculate(sample) {
			t.Errorf("%q gave %+v", n, r)
		}
	}
	for _, n := range []string{"0", "-1", "1.0", "1000,000", "1,00", "1,000,", "0,100", "1,000.00", "10,000,001", "1e3", "1 000"} {
		i := sample
		i.Visitors = n
		if r := calculate(i); r.Error == "" {
			t.Errorf("accepted %q", n)
		}
	}
}

func TestWholeSignupFloorAndCeiling(t *testing.T) {
	for _, c := range []struct {
		in                                   Input
		required, projected, direction, note string
	}{
		{Input{"20", "25", "5", "4", "1000"}, "40", "40", "even", "every whole signup"},
		{Input{"20", "25", "5", "3.9999", "1000"}, "40", "39.999", "loss", "need 1 signup"},
		{Input{"20", "25", "5", "4.19", "1000"}, "40", "41.9", "gain", "lose 1 signup"},
		{Input{"10", "30", "5,5", "1.90", "1000"}, "19", "19", "gain", "every whole signup"},
		{Input{"20", "10", "55", "100", "1000"}, "1,100", "1,000", "loss", "only 1,000 visits"},
		{Input{"25", "25", "0", "0", "1000"}, "0", "0", "even", "zero"},
		{Input{"0.30", "0.15", "50", "100", "3"}, "3", "3", "even", "every whole signup"},
		{Input{"0.01", "0.01", "50.0001", "50", "2"}, "2", "1", "even", "need 1 signup"},
		{Input{"0.01", "1000000", "0.0001", "0", "1"}, "1", "0", "even", "need 1 signup"},
	} {
		o := calculate(c.in)
		if o.Error != "" || o.RequiredSignups != c.required || o.ProposedSignups != c.projected ||
			o.Direction != c.direction || !strings.Contains(o.Buffer, c.note) {
			t.Errorf("%+v gave %+v", c.in, o)
		}
	}
}
func TestExactRevenueAtLimits(t *testing.T) {
	r := calculate(Input{"1000000", "0.01", "100", "100", "10,000,000"})
	if r.Possible || r.Before != "$10,000,000,000,000.00" || r.After != "$100,000.00" ||
		r.RequiredSignups != "1,000,000,000,000,000" || r.Threshold != "Over 100%" {
		t.Errorf("maximum: %+v", r)
	}
	r = calculate(Input{"2.01", "1", "50", "100", "1"})
	if r.Before != "$1.01" || r.Change != "$0.01 less" || r.RequiredSignups != "2" {
		t.Errorf("half cent: %+v", r)
	}
}

func TestPriceOptions(t *testing.T) {
	result := calculate(sample)
	for idx, want := range []string{"50", "45", "40", "37", "34"} {
		if result.Options[idx].Count != want {
			t.Fatal(result.Options)
		}
	}
	if result.Options[2].Rate != result.Threshold {
		t.Fatal("central option differs from main result")
	}
	if calculate(Input{"1", "0.01", "5", "5", "1000"}).Options[0].Count != "Unreachable" {
		t.Fatal("unreachable option")
	}
}
