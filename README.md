# Exercices NoSQL

Ce dépôt contient des exercices MongoDB et Valkey. Chaque section ci-dessous
décrit un exercice indépendant : le code correspondant se trouve dans
`course_setup/support/src/mongo.ts` ou `course_setup/support/src/valkey.ts`.

Pour lancer les scripts avec Docker Compose :

```bash
docker compose -f course_setup/support/compose.yml run --rm app npm run dev:mongo
docker compose -f course_setup/support/compose.yml run --rm app npm run dev:valkey
```

## Exercice MongoDB 1 : rechercher dans un document

### Objectif

Récupérer les produits de la catégorie `accessories` dont la quantité en stock
est supérieure ou égale à `20`.

### Solution

```javascript
db.products.find({
  "categories.id": "accessories",
  "stock.quantity": { $gte: 20 }
})
```

### Résultat attendu

La requête renvoie uniquement les documents produits correspondant à la fois à
la catégorie demandée et au seuil de stock.

## Exercice MongoDB 2 : attention aux tableaux

### Objectif

Trouver les produits ayant au moins une variante dont le prix est inférieur à
`1600 €` et dont le stock est strictement positif.

### Solution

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

`$elemMatch` garantit que le prix et le stock proviennent de la même variante.

## Exercice MongoDB 3 : modifier un document imbriqué

### Objectif

Modifier uniquement `stock.quantity` du produit `product-1`, sans remplacer
les autres propriétés de `stock`.

### Solution

```javascript
db.products.updateOne(
  { _id: "product-1" },
  { $set: { "stock.quantity": 8 } }
)
```

### Résultat attendu

Le document conserve `reserved` et `warehouse` :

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

### Objectif

Accélérer les recherches sur `categories.id` et vérifier que MongoDB utilise
l'index créé.

### Solution

```javascript
db.products.createIndex({ "categories.id": 1 })

db.products.find({
  "categories.id": "accessories"
}).hint({ "categories.id": 1 }).explain("executionStats")
```

### Résultat attendu

Le plan d'exécution doit contenir un `IXSCAN`, preuve que MongoDB parcourt
l'index plutôt que toute la collection. Le script TypeScript ajoute
également `hint()` pour rendre la démonstration prévisible.

## Exercice MongoDB 5 : filtrer et projeter les commandes

### Objectif

Récupérer les commandes payées depuis le 1er septembre 2026, avec uniquement
l'identifiant de commande, l'identifiant client et le nombre de lignes.

### Solution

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

`$match` filtre les documents puis `$project` sélectionne et transforme les
champs retournés.

## Exercice MongoDB 6 : chiffre d'affaires par catégorie

### Objectif

Calculer le chiffre d'affaires des commandes payées pour chaque catégorie.

### Solution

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

`$unwind` crée un document temporaire par ligne, puis `$group` additionne les
montants pour chaque catégorie.

## Exercice MongoDB 7 : produits les plus vendus

### Objectif

Identifier les cinq produits ayant les plus grandes quantités vendues dans les
commandes payées.

### Solution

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

Les lignes sont additionnées par produit, puis les résultats sont triés du plus
vendu au moins vendu avant la limite.

## Exercice Valkey 1 : compter les vues d'un produit

### Objectif

Conserver un compteur entier pour le nombre de vues d'un produit.

### Structure choisie

Une chaîne sous `product:<id>:views`, manipulée avec `INCR`.

```javascript
await valkey.set("product:1:views", "0")
const viewCount = await valkey.incr("product:1:views")
```

## Exercice Valkey 2 : enregistrer une session utilisateur

### Objectif

Stocker plusieurs propriétés liées à une session.

### Structure choisie

Un hash sous `session:<userId>`.

```javascript
await valkey.hset("session:user:1", {
  userId: "user-1",
  role: "customer",
  cartId: "cart-1"
})
const session = await valkey.hgetall("session:user:1")
```

## Exercice Valkey 3 : mémoriser les derniers produits consultés

### Objectif

Conserver les vingt derniers produits consultés par un utilisateur.

### Structure choisie

Une liste sous `user:<userId>:recent-products`, avec `LPUSH` puis `LTRIM`.

```javascript
await valkey.lpush("user:1:recent-products", ["product-3", "product-2", "product-1"])
await valkey.ltrim("user:1:recent-products", 0, 19)
const recentProducts = await valkey.lrange("user:1:recent-products", 0, 19)
```

## Exercice Valkey 4 : vérifier l'état de connexion

### Objectif

Déterminer si un utilisateur possède une clé de session active.

### Structure choisie

Une clé d'authentification sous `auth:<userId>` ; son existence signifie que
l'utilisateur est considéré comme connecté.

```javascript
await valkey.set("auth:user:1", "connected")
const connected = await valkey.exists(["auth:user:1"]) === 1
```

## Exercice Valkey 5 : classer les produits les plus consultés

### Objectif

Maintenir un classement des produits selon leur nombre de vues.

### Structure choisie

Un sorted set nommé `products:most-viewed`, dont les scores représentent les
compteurs de vues.

```javascript
await valkey.zadd("products:most-viewed", {
  "product-1": 12,
  "product-2": 8,
  "product-3": 20
})
const mostViewed = await valkey.zrange(
  "products:most-viewed",
  { start: 0, end: 2 },
  { reverse: true }
)
```

## Exercice Valkey 6 : mettre une fiche produit en cache

### Objectif

Conserver rapidement une fiche produit complète.

### Structure choisie

Une chaîne JSON sous `cache:product:<id>`.

```javascript
await valkey.set(
  "cache:product:1",
  JSON.stringify({
    id: "product-1",
    name: "Laptop Pro 14",
    price: 1499,
    stock: 12
  })
)
const cachedProduct = await valkey.get("cache:product:1")
```

## Exercice Valkey 7 : envoyer une notification simple

### Objectif

Publier un message sur un canal Pub/Sub et recevoir ce message dans un abonné.

### Solution

L'abonné écoute le canal `notifications`, puis l'éditeur publie `hello`.

```javascript
await publisher.publish("hello", "notifications")
```

### Résultat attendu

Le callback de l'abonné reçoit `hello` sur le canal `notifications`. Pub/Sub
sert ici à transmettre un événement sans conserver le message.

## Exercice Valkey 8 : écrire et lire un Stream

### Objectif

Ajouter des événements persistants à une séquence ordonnée et les relire
ultérieurement.

### Solution

```javascript
await valkey.xadd(
  "stream:events",
  [["type", "product_updated"], ["productId", "product:1"]]
)

await valkey.xadd(
  "stream:events",
  [["type", "product_updated"], ["productId", "product:2"]]
)

const events = await valkey.xrange(
  "stream:events",
  InfBoundary.NegativeInfinity,
  InfBoundary.PositiveInfinity
)
```

### Résultat attendu

Le Stream contient deux événements présentant les champs `type` et
`productId`. Contrairement à Pub/Sub, les entrées restent disponibles dans
le Stream après leur publication.

Toutes les commandes Valkey ci-dessus sont regroupées dans
`course_setup/support/src/valkey.ts`, tandis que les commandes MongoDB sont
regroupées dans `course_setup/support/src/mongo.ts`. Les exercices restent
fonctionnellement indépendants.
