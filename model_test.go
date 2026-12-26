package main

import (
    "net/http/httptest"
    "strings"
    "testing"
)

func TestModel(t *testing.T) {
    for _,c:=range []struct{
        in Input
        threshold,change string
        possible bool
    }{
        {sample,"4%","$125.00 more",true},
        {Input{"20","25","5","4","1000"},"4%","No change",true},
        {Input{"20","10","5","6","1000"},"10%","$400.00 less",true},
        {Input{"20","10","55","",""},"Over 100%","",false},
        {Input{"0.30","0.15","50","",""},"100%","",true},
        {Input{"25","25","0","0","1000"},"0%","No change",true},
        {Input{"10","30","5,5","",""},"1.8333%","",true},
    } {
        o:=calculate(c.in)
        if o.Threshold!=c.threshold || o.Change!=c.change || o.Possible!=c.possible {t.Errorf("%+v gave %+v",c.in,o)}
    }
    for _,s:=range []string{"0","-1","","1.001","NaN","Inf","1e6"} {
        i:=sample
        i.Proposed=s
        if calculate(i).Error=="" {t.Errorf("accepted %q",s)}
    }
}

func TestPreview(t *testing.T) {
    req:=httptest.NewRequest("POST","/preview",strings.NewReader(`{"current":"20","proposed":"25","rate":"5","expected":"4.5","visitors":"1000"}`))
    req.Header.Set("Content-Type","application/json")
    w:=httptest.NewRecorder()
    routes().ServeHTTP(w,req)
    for _,part:=range []string{"datastar-patch-elements","4%","$125.00 more"} {
        if !strings.Contains(w.Body.String(),part){t.Errorf("missing %s in %s",part,w.Body.String())}
    }
}
