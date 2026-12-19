import {
  GlideClient,
  GlideClientConfiguration,
  InfBoundary,
} from "@valkey/valkey-glide";

const valkey = await GlideClient.createClient({
  addresses: [{
    host: process.env.VALKEY_HOST!,
    port: 6379,
  }],
});

await valkey.hset(
  "product:1",
  {
    id: "product-1",
    name: "Laptop Pro 14",
    price: "1499",
    stock: "12",
  },
);

const product = await valkey.hgetall("product:1");

console.log(product);

// 1. Compteur de vues : une chaine avec INCR
await valkey.set("product:1:views", "0");
const viewCount = await valkey.incr("product:1:views");
console.log("Nombre de vues :", viewCount);

// 2. Session utilisateur : un hash, chaque champ represente une propriete
await valkey.hset(
  "session:user:1",
  {
    userId: "user-1",
    role: "customer",
    cartId: "cart-1",
  },
);
const session = await valkey.hgetall("session:user:1");
console.log("Session utilisateur :", session);

// 3. Les 20 derniers produits consultes : une liste
await valkey.lpush("user:1:recent-products", ["product-3", "product-2", "product-1"]);
await valkey.ltrim("user:1:recent-products", 0, 19);
const recentProducts = await valkey.lrange("user:1:recent-products", 0, 19);
console.log("20 derniers produits consultes :", recentProducts);

// 4. Etat de connexion : existence d'une cle de session
await valkey.set("auth:user:1", "connected");
const connected = await valkey.exists(["auth:user:1"]) === 1;
console.log("Utilisateur connecte :", connected);

// 5. Classement des produits consultes : un sorted set
await valkey.zadd("products:most-viewed", {
  "product-1": 12,
  "product-2": 8,
  "product-3": 20,
});
const mostViewed = await valkey.zrange(
  "products:most-viewed",
  { start: 0, end: 2 },
  { reverse: true },
);
console.log("Produits les plus consultes :", mostViewed);

// 6. Fiche produit complete en cache : une chaine JSON
await valkey.set(
  "cache:product:1",
  JSON.stringify({
    id: "product-1",
    name: "Laptop Pro 14",
    price: 1499,
    stock: 12,
  }),
);
const cachedProduct = await valkey.get("cache:product:1");
console.log("Fiche produit en cache :", cachedProduct);

// 7. Notification simple : un abonne ecoute puis un editeur publie
let resolveNotification: ((message: string) => void) | undefined;
const notificationReceived = new Promise<string>((resolve) => {
  resolveNotification = resolve;
});

const subscriber = await GlideClient.createClient({
  addresses: [{
    host: process.env.VALKEY_HOST!,
    port: 6379,
  }],
  pubsubSubscriptions: {
    channelsAndPatterns: {
      [GlideClientConfiguration.PubSubChannelModes.Exact]: new Set(["notifications"]),
    },
    callback: (message) => {
      const text = typeof message.message === "string"
        ? message.message
        : message.message.toString("utf8");
      resolveNotification?.(text);
    },
  },
});

await valkey.publish("hello", "notifications");
console.log(await notificationReceived);

subscriber.close();

// 8. Ecrire et lire un stream
await valkey.xadd(
  "stream:events",
  [["type", "product_updated"], ["productId", "product:1"]],
);
await valkey.xadd(
  "stream:events",
  [["type", "product_updated"], ["productId", "product:2"]],
);

const streamEvents = await valkey.xrange(
  "stream:events",
  InfBoundary.NegativeInfinity,
  InfBoundary.PositiveInfinity,
);
console.log(streamEvents);

valkey.close();