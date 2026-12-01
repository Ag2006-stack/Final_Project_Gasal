export class NoDiscountStrategy {
  calculate(_subtotal) {
    return 0;
  }
}

export class PercentageCouponStrategy {
  constructor(percent) {
    this.percent = Number(percent || 0);
  }

  calculate(subtotal) {
    return Math.round((subtotal * this.percent) / 100);
  }
}

export class FixedAmountCouponStrategy {
  constructor(amount) {
    this.amount = Number(amount || 0);
  }

  calculate(subtotal) {
    return Math.min(subtotal, Math.max(0, Math.round(this.amount)));
  }
}

export class DiscountContext {
  constructor(strategy = new NoDiscountStrategy()) {
    this.strategy = strategy;
  }

  setStrategy(strategy) {
    this.strategy = strategy;
  }

  apply(subtotal) {
    return this.strategy.calculate(subtotal);
  }
}