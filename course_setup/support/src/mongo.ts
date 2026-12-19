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

await client.close()