import test from "node:test";
import assert from "node:assert/strict";
import { reverseEffect } from "../lib/savings.js";

test("membatalkan setoran mengurangi total dan gram", () => {
  const goal = { saved_amount: 21780000, grams: 8.5 };
  assert.deepEqual(reverseEffect(goal, { amount: 4600000, grams: 2 }), { saved_amount: 17180000, grams: 6.5 });
});

test("membatalkan penarikan mengembalikan total dan gram", () => {
  const goal = { saved_amount: 1000000, grams: 1 };
  assert.deepEqual(reverseEffect(goal, { amount: -500000, grams: -0.5 }), { saved_amount: 1500000, grams: 1.5 });
});

test("catatan tanpa gram tidak menyentuh gram", () => {
  assert.deepEqual(reverseEffect({ saved_amount: 3000000, grams: null }, { amount: 1000000, grams: null }), { saved_amount: 2000000 });
  assert.deepEqual(reverseEffect({ saved_amount: 3000000 }, { amount: 1000000 }), { saved_amount: 2000000 });
});

test("hasil tidak pernah di bawah nol, dan sen tetap akurat", () => {
  assert.deepEqual(reverseEffect({ saved_amount: 100, grams: 0.5 }, { amount: 500, grams: 1 }), { saved_amount: 0, grams: 0 });
  assert.equal(reverseEffect({ saved_amount: 20000.3 }, { amount: 0.1 }).saved_amount, 20000.2);
  assert.equal(reverseEffect({ saved_amount: 1, grams: 0.3 }, { amount: 0, grams: 0.1 }).grams, 0.2);
});
