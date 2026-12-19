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

## Exercice Valkey : choisir une structure

- **Nombre de vues d'un produit** : une chaîne avec `INCR`, sous la clé
  `product:<id>:views`.
- **Champs d'une session utilisateur** : un hash
  `session:<userId>`, avec les propriétés dans des champs séparés.
- **20 derniers produits consultés** : une liste `user:<userId>:recent-products`,
  limitée à 20 éléments avec `LPUSH` et `LTRIM`.
- **Savoir si un utilisateur est connecté** : une clé
  `auth:<userId>`. Son existence indique l'état connecté.
- **Classement des produits les plus consultés** : un sorted set
  `products:most-viewed`, avec le nombre de vues comme score.
- **Fiche produit complète en cache** : une chaîne JSON sous
  `cache:product:<id>`.

Les exemples sont implémentés dans
`course_setup/support/src/valkey.ts`.

## Exercice Valkey : notification simple

Une notification peut être publiée sur un canal Pub/Sub et reçue par un
abonné. L'abonné écoute le canal `notifications`, puis l'éditeur publie le
message `hello` :

```javascript
await publisher.publish("hello", "notifications")
```

L'implémentation TypeScript est ajoutée dans
`course_setup/support/src/valkey.ts`.

## Exercice Valkey : écrire et lire un Stream

Deux événements peuvent être ajoutés au Stream `stream:events`, avec les
champs `type` et `productId`. Ils sont ensuite lus depuis l'ID `0-0` jusqu'au
dernier ID disponible :

```javascript
await valkey.xadd(
  "stream:events",
  [["type", "product_updated"], ["productId", "product:1"]]
)

const events = await valkey.xrange(
  "stream:events",
  InfBoundary.NegativeInfinity,
  InfBoundary.PositiveInfinity
)
console.log(events)
```

L'implémentation TypeScript est ajoutée dans
`course_setup/support/src/valkey.ts`.

## Exercice MongoDB 2 : attention aux tableaux

Les produits possédant une variante coûtant moins de `1600 €` et ayant du
stock disponible peuvent être récupérés avec la requête suivante :

```javascript
db.products.find({
  variants: {
    $elemMatch: {
      price: { $lt: 1600 },
      stock: { $gt: 0 }
    }
  }
})
```

La requête est également implémentée dans
`course_setup/support/src/mongo.ts`.

## Exercice MongoDB 3 : modifier un document imbriqué

Pour modifier uniquement la quantité disponible du produit `product-1` sans
remplacer l'objet `stock`, il faut utiliser la notation pointée :

```javascript
db.products.updateOne(
  { _id: "product-1" },
  { $set: { "stock.quantity": 8 } }
)
```

Le document obtenu conserve les propriétés `reserved` et `warehouse` :

```javascript
{
  _id: "product-1",
  stock: {
    quantity: 8,
    reserved: 3,
    warehouse: "PARIS"
  }
}
```

## Exercice MongoDB 4 : créer et utiliser un index

Pour accélérer la recherche des produits de la catégorie `accessories`, il faut
créer un index sur le champ `categories.id`, puis réutiliser le filtre :

```javascript
db.products.createIndex({ "categories.id": 1 })

db.products.find({
  "categories.id": "accessories"
})
```

Le résultat de `explain("executionStats")` doit présenter un `IXSCAN`, qui
confirme l'utilisation de l'index. Le script force cet index avec `hint()` afin
que la démonstration reste vérifiable sur le petit jeu de données fourni.

## Exercice MongoDB 5 : filtrer et projeter les commandes

Pour récupérer uniquement les commandes payées créées depuis le 1er septembre
2026 et obtenir les champs demandés, il faut utiliser une agrégation :

```javascript
db.commands.aggregate([
  {
    $match: {
      status: "paid",
      createdAt: { $gte: new Date("2026-09-01T00:00:00Z") }
    }
  },
  {
    $project: {
      _id: 0,
      commandId: "$_id",
      customerId: "$customer.id",
      linesCount: { $size: "$lines" }
    }
  }
])
```

Le script TypeScript équivalent est ajouté dans
`course_setup/support/src/mongo.ts`.

## Exercice MongoDB 6 : chiffre d'affaires par catégorie

Pour additionner le montant des lignes des commandes payées et les regrouper
par catégorie, il faut désimbriquer les lignes puis utiliser `$group` :

```javascript
db.commands.aggregate([
  { $match: { status: "paid" } },
  { $unwind: "$lines" },
  {
    $group: {
      _id: "$lines.categoryId",
      revenue: {
        $sum: {
          $multiply: ["$lines.quantity", "$lines.unitPrice"]
        }
      }
    }
  }
])
```

## Exercice MongoDB 7 : produits les plus vendus

À partir des commandes payées, il faut désimbriquer les lignes, additionner les
quantités par produit, trier du plus vendu au moins vendu puis limiter le
résultat à cinq produits :

```javascript
db.commands.aggregate([
  { $match: { status: "paid" } },
  { $unwind: "$lines" },
  {
    $group: {
      _id: "$lines.product.id",
      totalQuantity: { $sum: "$lines.quantity" }
    }
  },
  { $sort: { totalQuantity: -1 } },
  { $limit: 5 }
])
```

La requête est également implémentée dans
`course_setup/support/src/mongo.ts`.