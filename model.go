package main

import (
    "fmt"
    "math"
    "regexp"
    "strconv"
    "strings"
)

type Input struct { Current, Proposed, Rate, Expected, Visitors string }
var sample = Input{"20","25","5","4.5","1000"}
type Result struct {
    Error, Threshold, Note, Before, After, Change, Width, NewWidth string
    Possible, Forecast bool
}

var decimal = regexp.MustCompile("^[0-9]+([.][0-9]{1,4})?$")
func number(s string, max float64, places int) (float64,bool) {
    s = strings.ReplaceAll(strings.TrimSpace(s), ",", ".")
    _, fraction, _ := strings.Cut(s,".")
    n, err := strconv.ParseFloat(s,64)
    return n, decimal.MatchString(s) && len(fraction)<=places && err==nil && n>=0 && n<=max
}
func format(n float64) string {
    return strings.TrimRight(strings.TrimRight(fmt.Sprintf("%.4f",n),"0"),".")
}
func money(n float64) string {
    s := fmt.Sprintf("%.2f", math.Round(n*100)/100)
    for i:=len(s)-6; i>0; i-=3 { s=s[:i]+","+s[i:] }
    return "$"+s
}
func calculate(i Input) Result {
    a,ok:=number(i.Current,1e6,2)
    if !ok || a==0 {return Result{Error:"Enter a current price from $0.01 to $1,000,000."}}
    b,ok:=number(i.Proposed,1e6,2)
    if !ok || b==0 {return Result{Error:"Enter a proposed price from $0.01 to $1,000,000."}}
    r,ok:=number(i.Rate,100,4)
    if !ok {return Result{Error:"Current conversion must be between 0% and 100%."}}
    // Integer cents and ten-thousandths of a percent keep the 100% boundary exact.
    cents:=math.Round(b*100)
    numerator:=math.Round(a*100)*math.Round(r*10000)
    target:=numerator/cents/10000
    out:=Result{Possible:numerator<=cents*1e6, Threshold:format(target)+"%"}
    if target>0 && target<0.0001 {out.Threshold="<0.0001%"}
    delta:=math.Abs(r-target)
    units:=" percentage points"
    if math.Abs(delta-1)<1e-10 {units=" percentage point"}
    switch {
    case !out.Possible:
        out.Threshold="Over 100%"
        out.Note="Even if every visitor subscribes, this price cannot match current revenue."
    case r==0: out.Note="Any new subscriber would beat the current zero baseline."
    case a==b: out.Note="At the same price, conversion must hold steady."
    case delta<0.0001: out.Note="The required change is below 0.0001 percentage points."
    case b>a: out.Note="Conversion can fall by "+format(delta)+units+" without losing new monthly revenue."
    default: out.Note="Conversion needs to rise by "+format(delta)+units+" to match new monthly revenue."
    }
    if strings.TrimSpace(i.Expected)=="" {return out}
    e,ok:=number(i.Expected,100,4)
    if !ok {return Result{Error:"Expected conversion must be between 0% and 100%, or blank."}}
    v,ok:=number(i.Visitors,1e7,0)
    if !ok || v==0 {return Result{Error:"Enter 1 to 10,000,000 monthly visitors using digits only."}}
    x,y:=a*r*v/100,b*e*v/100
    scale:=math.Max(0.01,math.Max(x,y))
    out.Forecast=true
    out.Before,out.After=money(x),money(y)
    out.Width,out.NewWidth=format(100*x/scale),format(100*y/scale)
    diff:=(math.Round(y*100)-math.Round(x*100))/100
    out.Change="No change"
    if diff>0 {out.Change=money(diff)+" more"}
    if diff<0 {out.Change=money(-diff)+" less"}
    return out
}
