import { MongoClient } from "mongodb";

const client = new MongoClient(process.env.MONGO_URL!);

await client.connect();

const product = await client
  .db("marketplace")
  .collection("products")
  .find({
    variants: {
      $elemMatch: {
        price: { $lt: 1600 },
        stock: { $gt: 0 },
      },
    },
  })
  .toArray();

console.log("Produits trouvés :", product);

const updateResult = await client
  .db("marketplace")
  .collection("products")
  .updateOne(
    { _id: "product-1" },
    { $set: { "stock.quantity": 8 } },
  );

console.log("Produit modifié :", updateResult);

const updatedProduct = await client
  .db("marketplace")
  .collection("products")
  .findOne({ _id: "product-1" });

console.log("Document obtenu :", updatedProduct);

const products = client.db("marketplace").collection("products");
const categoryFilter = { "categories.id": "accessories" };
const categoryIndex = await products.createIndex({ "categories.id": 1 });
console.log("Index créé :", categoryIndex);

const categoryProducts = await products
  .find(categoryFilter)
  .hint({ "categories.id": 1 })
  .toArray();
console.log("Produits de la catégorie accessories :", categoryProducts);

const categoryExplain = await products
  .find(categoryFilter)
  .hint({ "categories.id": 1 })
  .explain("executionStats");
console.log("Plan d'exécution :", JSON.stringify(categoryExplain, null, 2));

const paidCommands = await client
  .db("marketplace")
  .collection("commands")
  .aggregate([
    {
      $match: {
        status: "paid",
        createdAt: { $gte: new Date("2026-09-01T00:00:00Z") },
      },
    },
    {
      $project: {
        _id: 0,
        commandId: "$_id",
        customerId: "$customer.id",
        linesCount: { $size: "$lines" },
      },
    },
  ])
  .toArray();
console.log("Commandes trouvées :", paidCommands);

const revenueByCategory = await client
  .db("marketplace")
  .collection("commands")
  .aggregate([
    { $match: { status: "paid" } },
    { $unwind: "$lines" },
    {
      $group: {
        _id: "$lines.categoryId",
        revenue: {
          $sum: {
            $multiply: ["$lines.quantity", "$lines.unitPrice"],
          },
        },
      },
    },
  ])
  .toArray();
console.log("Chiffre d'affaires par catégorie :", revenueByCategory);

const topProducts = await client
  .db("marketplace")
  .collection("commands")
  .aggregate([
    { $match: { status: "paid" } },
    { $unwind: "$lines" },
    {
      $group: {
        _id: "$lines.product.id",
        totalQuantity: { $sum: "$lines.quantity" },
      },
    },
    { $sort: { totalQuantity: -1 } },
    { $limit: 5 },
  ])
  .toArray();
console.log("Top produits vendus :", topProducts);

await client.close()