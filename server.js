import express from "express";
import fetch from "node-fetch";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json());

const SHOPIFY_SHOP = process.env.SHOPIFY_SHOP;
const SHOPIFY_ADMIN_TOKEN = process.env.SHOPIFY_ADMIN_TOKEN;

async function shopifyFetch(endpoint, options = {}) {
  const url = `https://${SHOPIFY_SHOP}/admin/api/2025-10/${endpoint}`;
  const res = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Access-Token": SHOPIFY_ADMIN_TOKEN,
    },
    ...options,
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw { status: res.status, data };
  }

  return res.json();
}

app.delete("/api/delete-customer", async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    const search = await shopifyFetch(`customers/search.json?query=email:${email}`);
    const customer = search.customers?.[0];

    if (!customer) {
      return res.status(404).json({ message: "Customer not found in this store" });
    }

    const customerId = customer.id;
    const ordersCount = customer.orders_count ?? 0;

    console.log(`Customer found: ID=${customerId}, Orders=${ordersCount}`);

    if (ordersCount === 0) {
      await shopifyFetch(`customers/${customerId}.json`, {
        method: "DELETE",
      });
      return res.json({ message: "Customer deleted successfully" });
    }

    const anonymizedData = {
      customer: {
        first_name: "Deleted",
        last_name: "User",
        email: `deleted_${customerId}@example.com`,
        phone: null,
        verified_email: false,
        addresses: [],
        note: "Anonymized due to account deletion request",
      },
    };

    await shopifyFetch(`customers/${customerId}.json`, {
      method: "PUT",
      body: JSON.stringify(anonymizedData),
    });

    res.json({ message: "Customer anonymized successfully" });
  } catch (err) {
    console.error("❌ Error in anonymization:", err);
    res.status(err.status || 500).json({
      message: "Shopify API error",
      error: err,
    });
  }
});

app.get("/api/test", async (req, res) => {
  try {
    const data = await shopifyFetch("customers.json?limit=2");
    res.json(data);
  } catch (e) {
    console.error("❌ Test failed:", e);
    res.status(e.status || 500).json(e.data || e);
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
