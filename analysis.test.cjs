const assert = require("node:assert/strict"),
  model = require("./analysis.js");
assert.equal(model(100, 10, 0, 20, 25, 5, 100, 5).contribution, 500);
assert.equal(model(100, 10, 0, 20, 25, 5, 100, 0).ltv, null);
const x = model(100, 10, -1, 50, 10, 10, 40, 5);
assert.equal(x.units, 20);
assert.equal(x.gross, 0.8);
assert.equal(x.ltv, 600);
assert.equal(model(20, 10, 0, 0, 10, 10, 40, 5).payback, null);
assert.equal(model.parse("1,000", "visitors"), 1000);
assert.ok(Number.isNaN(model.parse("0.001", "proposed")));
assert.equal(model.parse("0,01", "proposed"), 0.01);
assert.ok(Number.isNaN(model.parse("1,00", "visitors")));
assert.equal(model.breakEven(20, 5, 25), 4);
assert.equal(model.breakEven(20, 5, 0), null);
assert.equal(model.breakEven(30, 0, 10), 0);

assert.equal(model.rateLabel(1000000, 100, 999999.99), "Over 100%");
assert.equal(model.rateLabel(0.01, 0.0001, 1000000), "<0.0001%");
assert.equal(model.rateLabel(20, 5, 30), "3.3333%");
assert.equal(model.rateLabel(0.14, 50, 0.07), "100%");
assert.equal(model.revenueAt(25, 4.5, 1000), 1125)
assert.equal(model.revenueAt(25, 0, 500), 0)
assert.equal(model.revenueAt(25, NaN, 500), null)
assert.equal(model.revenueAt(25, 101, 500), null)
const samples = model.samplePrices(0.5, 1100, 1, 1000);
assert.ok(samples.includes(1) && samples.includes(1000));
assert.ok(samples.every((v,i)=>!i || v >= samples[i-1] && v / samples[i-1] < 1.04));
assert.equal(model.conversionGap(4.5,4),"0.5 points above break-even");
assert.equal(model.conversionGap(3,4),"1 point below break-even");
assert.equal(model.conversionGap(4,4),"At break-even");
assert.equal(model.conversionGap(0.2,0.199999),"<0.0001 points above break-even");
assert.equal(model.conversionGap(0.1+0.2,0.3),"At break-even");

assert.deepEqual(model.discounts(10), [0,5,10,15,20])
assert.deepEqual(model.discounts(99), [0,89,94,99])
assert.deepEqual(model.discounts(0), [0,5,10])
assert.deepEqual(model.discounts(1.5), [0,1.5,6.5,11.5])
assert.ok(model.discounts(10.1).includes(0.1));
