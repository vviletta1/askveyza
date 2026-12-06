(() => {
  const catalog = {
    tiers: ['One tier', 'Two tiers', 'Three tiers', 'Four tiers', 'Five tiers', 'Six tiers'],
    colors: {Ivory:'#f3e4cb', Blush:'#e799a8', Lavender:'#c2a5d8', Chocolate:'#81503e', Sage:'#a4b898', 'Sky blue':'#99bfdb', Peach:'#f3b79a', Buttercup:'#f1d888', Berry:'#ab5276', Teal:'#579896'},
    finishes: {Pearls:'pearls', Sprinkles:'sprinkles', Plain:'plain', 'Garden flowers':'flowers', 'Icing swags':'swags'},
    fillings: ['Ask the baker', 'Vanilla buttercream', 'Chocolate ganache', 'Raspberry preserves', 'Lemon curd']
  };
  if (typeof module !== 'undefined') module.exports = catalog;
  else window.cakeCatalog = catalog;
})();
