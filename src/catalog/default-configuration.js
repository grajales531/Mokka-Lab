export const PRODUCT_VARIANTS = [
  {
    productIds: [1, 2, 19, 20, 21, 22, 24, 34],
    options: [
      { name: "Corto (236 ml)", priceDelta: -15, isDefault: false },
      { name: "Chico (355 ml)", priceDelta: -8, isDefault: false },
      { name: "Mediano (473 ml)", priceDelta: 0, isDefault: true },
      { name: "Grande (591 ml)", priceDelta: 12, isDefault: false },
    ],
  },
  {
    productIds: [3],
    options: [
      { name: "2 piezas", priceDelta: -15, isDefault: false },
      { name: "3 piezas", priceDelta: 0, isDefault: true },
      { name: "4 piezas", priceDelta: 20, isDefault: false },
    ],
  },
  {
    productIds: [10],
    options: [
      { name: "3 tacos", priceDelta: 0, isDefault: true },
      { name: "5 tacos", priceDelta: 35, isDefault: false },
    ],
  },
  {
    productIds: [13],
    options: [
      { name: "4 piezas", priceDelta: 0, isDefault: true },
      { name: "6 piezas", priceDelta: 35, isDefault: false },
    ],
  },
  {
    productIds: [14],
    options: [
      { name: "1 bola", priceDelta: 0, isDefault: true },
      { name: "2 bolas", priceDelta: 25, isDefault: false },
      { name: "3 bolas", priceDelta: 45, isDefault: false },
    ],
  },
];

export const MODIFIER_GROUPS = [
  {
    code: "beverage-temperature", name: "Temperatura", description: "Preparación caliente, fría o extra caliente.",
    minSelections: 1, maxSelections: 1, required: true, productIds: [1, 2, 19, 22, 24, 34],
    options: [["Caliente", 0, true], ["Fría", 0], ["Extra caliente", 0]],
  },
  {
    code: "milk-choice", name: "Tipo de leche", description: "Leches tradicionales y alternativas vegetales.",
    minSelections: 1, maxSelections: 1, required: true, productIds: [1, 19, 22, 24, 34],
    options: [["Entera", 0, true], ["Semidescremada", 0], ["Light", 0], ["Deslactosada", 5], ["Avena", 12], ["Almendra", 12], ["Soya", 12], ["Coco", 12], ["Con proteína", 18]],
  },
  {
    code: "espresso-roast", name: "Tipo de espresso", description: "Perfil y nivel de cafeína del espresso.",
    minSelections: 1, maxSelections: 1, required: true, productIds: [1, 2, 24],
    options: [["Espresso clásico", 0, true], ["Tueste suave", 0], ["Ristretto", 0], ["Carga larga", 0], ["Descafeinado", 0], ["Mitad descafeinado", 0]],
  },
  {
    code: "espresso-shots", name: "Shots de espresso", description: "Cantidad adicional de espresso.",
    minSelections: 1, maxSelections: 1, required: true, productIds: [1, 2, 24],
    options: [["Sin shot adicional", 0, true], ["1 shot adicional", 15], ["2 shots adicionales", 30], ["3 shots adicionales", 45]],
  },
  {
    code: "sweetness-level", name: "Nivel de dulzor", description: "Ajusta la dulzura sin cambiar silenciosamente la receta.",
    minSelections: 1, maxSelections: 1, required: true, productIds: [1, 2, 19, 20, 21, 22, 24, 34],
    options: [["Sin endulzar", 0], ["Ligero", 0], ["Normal", 0, true], ["Extra dulce", 0]],
  },
  {
    code: "sweetener-type", name: "Endulzante", description: "Elige endulzante o conserva la receta sin añadirlo.",
    minSelections: 0, maxSelections: 1, required: false, productIds: [1, 2, 19, 20, 21, 22, 24, 34],
    options: [["Azúcar", 0], ["Azúcar mascabado", 2], ["Stevia", 0], ["Endulzante sin calorías", 0], ["Miel", 8]],
  },
  {
    code: "flavored-syrups", name: "Jarabes y sabores", description: "Hasta dos sabores por bebida.",
    minSelections: 0, maxSelections: 2, required: false, productIds: [1, 2, 19, 22, 24, 34],
    options: [["Vainilla", 10], ["Caramelo", 10], ["Avellana", 10], ["Mocha", 10], ["Chocolate blanco", 12], ["Canela", 10], ["Miel", 10], ["Vainilla sin azúcar", 10]],
  },
  {
    code: "syrup-pumps", name: "Cantidad de jarabe", description: "Número de bombas cuando se añade jarabe o salsa; puede omitirse si no se eligió sabor.",
    minSelections: 0, maxSelections: 1, required: false, productIds: [1, 2, 19, 22, 24, 34],
    options: [["1 bomba", 0], ["2 bombas", 0], ["3 bombas", 0], ["4 bombas", 0], ["5 bombas", 3], ["6 bombas", 6]],
  },
  {
    code: "ice-level", name: "Nivel de hielo", description: "Disponible cuando la preparación sea fría.",
    minSelections: 0, maxSelections: 1, required: false, productIds: [1, 2, 19, 20, 21, 22, 24, 34],
    options: [["Sin hielo", 0], ["Poco hielo", 0], ["Hielo normal", 0, true], ["Hielo extra", 0]],
  },
  {
    code: "foam-level", name: "Espuma", description: "Cantidad y tipo de espuma.",
    minSelections: 0, maxSelections: 1, required: false, productIds: [1, 19, 22, 24, 34],
    options: [["Sin espuma", 0], ["Espuma ligera", 0], ["Espuma normal", 0, true], ["Espuma extra", 0], ["Espuma fría", 15]],
  },
  {
    code: "cold-foam", name: "Crema o espuma fría", description: "Acabado frío opcional para bebidas compatibles.",
    minSelections: 0, maxSelections: 1, required: false, productIds: [1, 2, 19, 22, 24, 34],
    options: [["Espuma fría natural", 15], ["Espuma fría de vainilla", 18], ["Espuma fría vegetal", 20], ["Espuma fría con proteína", 24]],
  },
  {
    code: "whipped-cream", name: "Crema batida", description: "Control de crema batida.",
    minSelections: 0, maxSelections: 1, required: false, productIds: [1, 19, 22, 24, 34],
    options: [["Sin crema", 0], ["Crema ligera", 0], ["Crema normal", 0, true], ["Crema extra", 8]],
  },
  {
    code: "beverage-toppings", name: "Toppings de bebida", description: "Acabados opcionales; selecciona hasta tres.",
    minSelections: 0, maxSelections: 3, required: false, productIds: [1, 19, 22, 24, 34],
    options: [["Canela", 0], ["Cocoa", 0], ["Caramelo", 8], ["Chocolate", 8], ["Galleta triturada", 10], ["Nuez", 12]],
  },
  {
    code: "beverage-drizzle", name: "Salsas y drizzle", description: "Salsas de acabado en paredes o sobre la bebida.",
    minSelections: 0, maxSelections: 2, required: false, productIds: [1, 19, 22, 24, 34],
    options: [["Caramelo", 8], ["Chocolate", 8], ["Chocolate blanco", 10], ["Miel", 8]],
  },
  {
    code: "juice-flavor", name: "Sabor del jugo", description: "Preparación disponible según inventario.",
    minSelections: 1, maxSelections: 1, required: true, productIds: [20],
    options: [["Naranja", 0, true], ["Toronja", 5], ["Verde", 12], ["Fruta de temporada", 10]],
  },
  {
    code: "lemonade-style", name: "Estilo de limonada", description: "Base natural o mineral.",
    minSelections: 1, maxSelections: 1, required: true, productIds: [21],
    options: [["Agua natural", 0, true], ["Agua mineral", 10]],
  },
  {
    code: "juice-pulp", name: "Pulpa del jugo", description: "Cantidad de pulpa para jugos recién preparados.",
    minSelections: 1, maxSelections: 1, required: true, productIds: [20],
    options: [["Sin pulpa", 0], ["Pulpa ligera", 0], ["Pulpa normal", 0, true]],
  },
  {
    code: "chai-intensity", name: "Intensidad del chai", description: "Proporción del concentrado de chai.",
    minSelections: 1, maxSelections: 1, required: true, productIds: [22],
    options: [["Suave", 0], ["Receta estándar", 0, true], ["Intenso", 8]],
  },
  {
    code: "matcha-scoops", name: "Cantidad de matcha", description: "Ajusta la intensidad del matcha por medidas.",
    minSelections: 1, maxSelections: 1, required: true, productIds: [34],
    options: [["1 medida", 0], ["2 medidas", 0, true], ["3 medidas", 10], ["4 medidas", 20]],
  },
  {
    code: "egg-doneness", name: "Término del huevo", description: "Selecciona el término de cocción.",
    minSelections: 1, maxSelections: 1, required: true, productIds: [4, 11],
    options: [["Tierno", 0], ["Medio", 0, true], ["Bien cocido", 0]],
  },
  {
    code: "spice-level", name: "Nivel de picante", description: "Nivel de picante de salsas y guisos.",
    minSelections: 1, maxSelections: 1, required: true, productIds: [4, 10, 13],
    options: [["Sin picante", 0], ["Suave", 0, true], ["Medio", 0], ["Alto", 0]],
  },
  {
    code: "bread-toasting", name: "Tostado del pan", description: "Nivel de tostado para panes y sándwiches.",
    minSelections: 1, maxSelections: 1, required: true, productIds: [5, 6, 7],
    options: [["Sin tostar", 0], ["Ligero", 0], ["Dorado", 0, true], ["Muy tostado", 0]],
  },
  {
    code: "bread-choice", name: "Tipo de pan", description: "Pan disponible para sándwiches y hamburguesas.",
    minSelections: 1, maxSelections: 1, required: true, productIds: [5, 6, 7],
    options: [["Blanco", 0, true], ["Integral", 5], ["Brioche", 8], ["Sin gluten", 15]],
  },
  {
    code: "cheese-choice", name: "Tipo de queso", description: "Queso principal del platillo.",
    minSelections: 1, maxSelections: 1, required: true, productIds: [5, 6, 7, 9, 11],
    options: [["Receta original", 0, true], ["Panela", 0], ["Manchego", 8], ["Provolone", 10], ["Sin queso", 0]],
  },
  {
    code: "main-side", name: "Guarnición", description: "Elige una guarnición para el platillo.",
    minSelections: 1, maxSelections: 1, required: true, productIds: [5, 6, 7, 9, 10, 12, 13],
    options: [["Papas", 0, true], ["Ensalada", 0], ["Fruta", 10], ["Sin guarnición", 0]],
  },
  {
    code: "savory-addons", name: "Extras del platillo", description: "Proteínas y complementos adicionales.",
    minSelections: 0, maxSelections: 4, required: false, productIds: [4, 5, 6, 7, 9, 10, 11, 12, 13],
    options: [["Queso adicional", 15], ["Aguacate", 22], ["Tocino", 25], ["Pollo", 30], ["Huevo", 18], ["Proteína extra", 35], ["Papas extra", 25], ["Salsa extra", 5]],
  },
  {
    code: "remove-ingredients", name: "Quitar ingredientes", description: "Exclusiones solicitadas por el cliente.",
    minSelections: 0, maxSelections: 8, required: false, productIds: [4, 5, 6, 7, 9, 10, 11, 12, 13],
    options: [["Sin cebolla", 0], ["Sin cilantro", 0], ["Sin queso", 0], ["Sin crema", 0], ["Sin tomate", 0], ["Sin lechuga", 0], ["Sin mayonesa", 0], ["Sin aderezo", 0]],
  },
  {
    code: "sauce-serving", name: "Salsas y aderezos", description: "Presentación de salsa o aderezo para alimentos.",
    minSelections: 0, maxSelections: 2, required: false, productIds: [4, 5, 6, 7, 9, 10, 12, 13],
    options: [["Salsa verde", 0], ["Salsa roja", 0], ["Aderezo de la casa", 0], ["Aderezo César", 0], ["Mayonesa", 0], ["Servir aparte", 0]],
  },
  {
    code: "breakfast-addons", name: "Complementos de desayuno", description: "Complementos para desayunos.",
    minSelections: 0, maxSelections: 3, required: false, productIds: [3, 4, 11],
    options: [["Fruta", 15], ["Miel", 8], ["Mantequilla", 6], ["Mermelada", 6], ["Pan extra", 12], ["Huevo adicional", 18]],
  },
  {
    code: "dessert-serving", name: "Presentación del postre", description: "Temperatura de servicio.",
    minSelections: 1, maxSelections: 1, required: true, productIds: [8, 14, 15, 16, 17, 18],
    options: [["Temperatura ambiente", 0, true], ["Caliente", 0], ["Frío", 0]],
  },
  {
    code: "dessert-addons", name: "Extras del postre", description: "Acompañamientos y toppings.",
    minSelections: 0, maxSelections: 3, required: false, productIds: [3, 8, 14, 15, 16, 17, 18],
    options: [["Bola de helado", 22], ["Crema batida", 8], ["Chocolate", 8], ["Caramelo", 8], ["Fruta", 15], ["Nuez", 12]],
  },
];

export const ALLERGENS = [
  ["gluten", "Gluten"], ["dairy", "Lácteos"], ["egg", "Huevo"], ["nuts", "Frutos secos"],
  ["soy", "Soya"], ["fish", "Pescado"], ["sesame", "Sésamo"],
];

export const DIETARY_TAGS = [
  ["vegetarian", "Vegetariano"], ["vegan-base", "Base vegana"], ["gluten-free-base", "Base sin gluten"],
  ["contains-caffeine", "Contiene cafeína"], ["customizable", "Personalizable"],
];

export const PRODUCT_ALLERGENS = {
  gluten: [3, 5, 6, 7, 8, 9, 15, 16, 17, 18],
  dairy: [1, 3, 5, 6, 7, 8, 9, 11, 14, 15, 16, 17, 18, 19, 22, 24, 34],
  egg: [3, 5, 6, 7, 8, 9, 11, 12, 15, 16, 17, 18],
  nuts: [8, 15, 16, 17, 18],
  soy: [5, 6, 7],
  fish: [12],
  sesame: [5, 6, 7],
};

export const PRODUCT_DIETARY_TAGS = {
  vegetarian: [1, 2, 3, 8, 11, 14, 15, 16, 17, 18, 19, 20, 21, 22, 24, 34],
  "vegan-base": [2, 20, 21],
  "gluten-free-base": [1, 2, 14, 19, 20, 21, 22, 24, 34],
  "contains-caffeine": [1, 2, 19, 22, 24, 34],
  customizable: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 24, 34],
};
