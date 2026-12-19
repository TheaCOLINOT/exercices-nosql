# exercices-nosql

## Exercice MongoDB 1 : rechercher dans un document

Les produits de la catégorie `accessories` ayant au moins `20` unités en stock
peuvent être récupérés avec la requête suivante :

```javascript
db.products.find({
  "categories.id": "accessories",
  "stock.quantity": { $gte: 20 }
})
```

La requête est également implémentée dans
`course_setup/support/src/mongo.ts`.