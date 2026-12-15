// Public product names; capacities and fixed price multipliers are simulator rules.
(function (root) {
  const products = [
    {id: 'standard', name: 'UberX', seats: 4, multiplier: 100, description: 'Everyday rides', vehicle: 'Silver sedan'},
    {id: 'comfort', name: 'Comfort', seats: 4, multiplier: 130, description: 'Extra room to relax', vehicle: 'Silver premium sedan'},
    {id: 'xl', name: 'UberXL', seats: 6, multiplier: 160, description: 'Room for your group', vehicle: 'Silver SUV'},
    {id: 'black', name: 'Black', seats: 4, multiplier: 220, description: 'A premium ride', vehicle: 'Black luxury sedan'}
  ];
  const amount = (base, id) => {
    const product = products.find(p => p.id === id);
    if (!product) throw Object.assign(new Error('Unknown ride type.'), {code: 'invalid_arguments'});
    return Math.round(base * product.multiplier / 100);
  };
  function eligibility(product, fare, arrival, constraints = {}) {
    if (product.seats < (constraints.passenger_count || 1)) return 'Not enough seats';
    if (constraints.max_fare_cents !== undefined && fare > constraints.max_fare_cents) return 'Over budget';
    const allowed = {any: ['standard','comfort','xl','black'], comfort: ['comfort','black'], large_vehicle: ['xl'], premium: ['black']};
    if (!(allowed[constraints.preference || 'any'] || []).includes(product.id)) return 'Does not match preference';
    if (constraints.arrive_by && Date.parse(arrival) > Date.parse(constraints.arrive_by)) return 'Estimated arrival is too late';
    return null;
  }
  const api = {products, amount, eligibility};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.UberProducts = api;
})(globalThis);
