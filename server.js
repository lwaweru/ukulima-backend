require("dotenv").config();
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("./db");
const nodemailer = require("nodemailer");
const crypto = require("crypto");
const path = require("path");

const app = express();
app.use(express.static(path.join(__dirname, "public")));
app.use(cors());
app.use(express.json());
app.use("/images", express.static(path.join(__dirname, "images")));
// ✅ Email Transport
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// ✅ Test Route
app.get("/", (req, res) => {
  res.send("Ukulima Farm Market API Running...");
});

// ✅ Register
app.post("/api/auth/register", (req, res) => {
  const { name, email, password, phone, location, role } = req.body;

  if (!name || !email || !password || !phone || !location || !role) {
    return res.status(400).json({ message: "All fields are required." });
  }

  if (password.length < 8) {
    return res.status(400).json({ message: "Password must be at least 8 characters long." });
  }

  db.query("SELECT * FROM users WHERE email = ?", [email], (err, results) => {
    if (err) return res.status(500).json({ message: "Database error." });
    if (results.length > 0) return res.status(409).json({ message: "Email already registered." });

    bcrypt.hash(password, 10, (hashErr, hashedPassword) => {
      if (hashErr) return res.status(500).json({ message: "Error hashing password." });

      db.query(
        "INSERT INTO users (name, email, password, phone, location, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'active', NOW())",
        [name, email, hashedPassword, phone, location, role],
        (err2) => {
          if (err2) return res.status(500).json({ message: "Error creating user." });

          transporter.sendMail({
            from: `"Ukulima Farm Market" <${process.env.EMAIL_USER}>`,
            to: email,
            subject: "Welcome to Ukulima Farm Market!",
            text: `Hello ${name},\n\nThank you for signing up as a ${role}.\n\nUkulima Team`,
          }, (mailErr) => {
            if (mailErr) return res.status(500).json({ message: "User created but email failed." });
            res.status(201).json({ message: "Account created successfully!" });
          });
        }
      );
    });
  });
});

// ✅ Login
app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;

  db.query("SELECT * FROM users WHERE email = ?", [email], (err, results) => {
    if (err) return res.status(500).json({ message: "Database error." });
    if (results.length === 0) return res.status(401).json({ message: "Invalid credentials." });

    const user = results[0];
    
    // Optional: block suspended users
    if (user.status !== "active") {
      return res.status(401).json({ message: "Account is suspended." });
    }

    bcrypt.compare(password, user.password, (compareErr, isMatch) => {
      if (compareErr || !isMatch) return res.status(401).json({ message: "Invalid credentials." });

      const token = jwt.sign({ user_id: user.user_id, role: user.role }, process.env.JWT_SECRET, {
        expiresIn: "1d",
      });

      res.json({
        token,
        user: {
          user_id: user.user_id,
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone,
          location: user.location,
          status: user.status
        }
      });
    });
  });
});


// ✅ Forgot Password
app.post("/api/auth/forgot-password", (req, res) => {
  const { email } = req.body;

  db.query("SELECT * FROM users WHERE email = ?", [email], (err, results) => {
    if (err) return res.status(500).json({ message: "Database error." });
    if (results.length === 0) return res.status(404).json({ message: "Email not found." });

    const token = crypto.randomBytes(32).toString("hex");
    const expiry = new Date(Date.now() + 3600000); // 1 hour

    db.query(
      "UPDATE users SET reset_token = ?, reset_token_expiry = ? WHERE email = ?",
      [token, expiry, email],
      (err2) => {
        if (err2) return res.status(500).json({ message: "Error saving reset token." });

        const resetLink = `http://localhost:3000/SetNewPassword.html?token=${token}`;

        transporter.sendMail({
          from: `"Ukulima Farm Market" <${process.env.EMAIL_USER}>`,
          to: email,
          subject: "Password Reset Request",
          text: `Click the link below to reset your password:\n\n${resetLink}`,
        }, (mailErr) => {
          if (mailErr) return res.status(500).json({ message: "Token saved but email failed." });
          res.json({ message: "Reset email sent." });
        });
      }
    );
  });
});

// ✅ Reset Password
app.post("/api/auth/reset-password", (req, res) => {
  const { token, password } = req.body;

  console.log("Received token:", token);
  console.log("Received password:", password);

  if (!token || !password || password.length < 8) {
    console.log("Invalid input");
    return res.status(400).json({ message: "Token and password are required, and password must be at least 8 characters." });
  }

  db.query(
    "SELECT * FROM users WHERE reset_token = ? AND reset_token_expiry > NOW()",
    [token],
    (err, results) => {
      if (err) {
        console.error("DB SELECT error:", err);
        return res.status(500).json({ message: "Database error." });
      }
      if (results.length === 0) {
        console.log("Token not found or expired.");
        return res.status(400).json({ message: "Invalid or expired token." });
      }

      const user_id = results[0].user_id;
      bcrypt.hash(password, 10, (hashErr, hashedPassword) => {
        if (hashErr) {
          console.error("Hashing error:", hashErr);
          return res.status(500).json({ message: "Error hashing password." });
        }

        db.query(
          "UPDATE users SET password = ?, reset_token = NULL, reset_token_expiry = NULL WHERE user_id = ?",
          [hashedPassword, user_id],
          (err2) => {
            if (err2) {
              console.error("Update error:", err2);
              return res.status(500).json({ message: "Error updating password." });
            }
            res.json({ message: "Password reset successfully." });
          }
        );
      });
    }
  );
});


// ✅ Add Produce
app.post("/api/produce", (req, res) => {
  const {
    farmer_id,
    name,
    category_id,
    description,
    price_per_unit,
    quantity_available,
    unit,
    image_url,
  } = req.body;

  db.query(
    `INSERT INTO produce (farmer_id, name, category_id, description, price_per_unit, quantity_available, unit, image_url, is_available, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, NOW())`,
    [farmer_id, name, category_id, description, price_per_unit, quantity_available, unit, image_url],
    (err) => {
      if (err) {
        console.error("Add produce error:", err);
        return res.status(500).json({ message: "Error adding produce." });
      }
      res.status(201).json({ message: "Produce added successfully!" });
      console.log("🟢Incoming produce data:", req.body);
    }
  );
});

// ✅ Get Produce
// ✅ Get Produce
app.get("/api/produce", (req, res) => {
  const sql = `
    SELECT 
      p.produce_id,
      p.farmer_id,
      p.name,
      p.category_id,
      p.description,
      p.price_per_unit,
      p.quantity_available,
      p.unit,
      p.image_url,
      p.is_available,
      p.created_at,
      c.name AS category
    FROM produce p
    LEFT JOIN categories c ON p.category_id = c.category_id
    WHERE p.is_available = 1
    ORDER BY p.created_at DESC
  `;

  db.query(sql, (err, results) => {
    if (err) {
      console.error("Failed to fetch produce:", err);
      return res.status(500).json({ message: "Error fetching produce." });
    }
    res.json(results);
  });
});
app.delete("/api/produce/:id", (req, res) => {
  const { id } = req.params;

  const sql = "UPDATE produce SET is_available = 0 WHERE produce_id = ?";
  db.query(sql, [id], (err, result) => {
    if (err) {
      console.error("Failed to soft-delete produce:", err);
      return res.status(500).json({ message: "Failed to delete listing." });
    }

    res.json({ message: "Listing marked as unavailable." });
  });
});


// Find or create category
app.post("/api/categories/find-or-create", (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ message: "Category name required." });

  db.query("SELECT category_id FROM categories WHERE name = ?", [name], (err, results) => {
    if (err) return res.status(500).json({ message: "DB error" });

    if (results.length > 0) {
      return res.json({ category_id: results[0].category_id });
    } else {
      db.query("INSERT INTO categories (name) VALUES (?)", [name], (err2, result) => {
        if (err2) return res.status(500).json({ message: "Insert failed" });
        return res.json({ category_id: result.insertId });
      });
    }
  });
});
// Get all categories
app.get("/api/categories", (req, res) => {
  db.query("SELECT * FROM categories", (err, results) => {
    if (err) {
      console.error("Failed to fetch categories:", err);
      return res.status(500).json({ message: "Database error" });
    }

    res.json(results);
  });
});

// ✅ Get listings for farmer (example using produce table)
// ✅ Get listings for a specific farmer
app.get("/api/farmer/listings", (req, res) => {
  const userId = req.query.user_id;

  if (!userId) {
    return res.status(401).json({ message: "Unauthorized: Farmer not logged in" });
  }

  db.query(
    `SELECT p.*, c.name AS category 
     FROM produce p 
     LEFT JOIN categories c ON p.category_id = c.category_id 
     WHERE p.farmer_id = ? AND p.is_available = 1`,
    [userId],
    (err, results) => {
      if (err) {
        console.error("Farmer listings error:", err);
        return res.status(500).json({ message: "Error fetching listings." });
      }
      res.json(results);
    }
  );
});



// ✅ Submit Order
// ✅ Submit Order
app.post("/api/orders", (req, res) => {
  const { customer_id, items } = req.body;

  if (!customer_id || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: "Invalid order data" });
  }

  let total = 0;
  const produceIds = items.map(item => Number(item.produce_id));

  if (produceIds.some(isNaN)) {
    return res.status(400).json({ message: "Invalid produce_id format." });
  }

  // ✅ Step 1: Get customer's phone number
  db.query("SELECT phone FROM users WHERE user_id = ?", [customer_id], (err, userResults) => {
    if (err || userResults.length === 0) {
      console.error("Error fetching user phone:", err);
      return res.status(500).json({ message: "Error retrieving customer phone" });
    }

    const customerPhone = userResults[0].phone;

    // ✅ Step 2: Get produce prices, farmer_ids, and availability
    db.query(
      "SELECT produce_id, price_per_unit, farmer_id, is_available FROM produce WHERE produce_id IN (?)",
      [produceIds],
      (err, produceRows) => {
        if (err) {
          console.error("Error fetching produce prices:", err);
          return res.status(500).json({ message: "Error fetching produce" });
        }

        // ✅ Step 2.5: Check for unavailable items
        const unavailable = produceRows.filter(p => p.is_available === 0);
        if (unavailable.length > 0) {
          const names = unavailable.map(p => `ID: ${p.produce_id}`).join(", ");
          return res.status(400).json({ message: `The following items are unavailable: ${names}` });
        }

        // ✅ Step 3: Compute total order amount
        items.forEach(item => {
          const match = produceRows.find(p => p.produce_id == item.produce_id);
          if (match) {
            total += match.price_per_unit * item.quantity;
          }
        });

        // ✅ Step 4: Insert into `orders` with phone
        db.query(
          "INSERT INTO orders (customer_id, total_amount, status, phone, created_at) VALUES (?, ?, 'Pending', ?, NOW())",
          [customer_id, total, customerPhone],
          (err2, orderResult) => {
            if (err2) {
              console.error("Error inserting order:", err2);
              return res.status(500).json({ message: "Error creating order" });
            }

            const order_id = orderResult.insertId;

            // ✅ Step 5: Insert into `order_items`
            const orderItemsData = items.map(item => {
              const match = produceRows.find(p => p.produce_id == item.produce_id);
              return [
                order_id,
                item.produce_id,
                item.quantity,
                match ? match.price_per_unit : 0
              ];
            });

            db.query(
              "INSERT INTO order_items (order_id, produce_id, quantity, price) VALUES ?",
              [orderItemsData],
              (err3) => {
                if (err3) {
                  console.error("Error inserting order items:", err3);
                  return res.status(500).json({ message: "Order created but failed to insert items" });
                }

                // ✅ Step 6: Insert invoice (assumes single-farmer order)
                const firstProduce = produceRows.find(p => p.produce_id == items[0].produce_id);
                const farmer_id = firstProduce?.farmer_id || null;

                db.query(
                  "INSERT INTO invoices (order_id, issued_to, total, issued_at, farmer_id) VALUES (?, ?, ?, NOW(), ?)",
                  [order_id, customer_id, total, farmer_id],
                  (err4) => {
                    if (err4) {
                      console.error("Error inserting invoice:", err4);
                      return res.status(500).json({ message: "Order created but failed to generate invoice" });
                    }

                    res.status(201).json({ message: "Order and invoice created", order_id });
                  }
                );
              }
            );
          }
        );
      }
    );
  });
});




// ✅ Edit Order Quantity (only if Pending)
app.put("/api/orders/:orderId", (req, res) => {
  const orderId = req.params.orderId;
  const { quantity } = req.body;

  if (!quantity || isNaN(quantity) || quantity <= 0) {
    return res.status(400).json({ message: "Invalid quantity." });
  }

  const getOrderItemsSql = "SELECT produce_id FROM order_items WHERE order_id = ?";
  db.query(getOrderItemsSql, [orderId], (err, items) => {
    if (err || items.length === 0) {
      return res.status(404).json({ message: "Order items not found." });
    }

    const produceId = items[0].produce_id;

    const getPriceSql = "SELECT price_per_unit FROM produce WHERE produce_id = ?";
    db.query(getPriceSql, [produceId], (err2, produce) => {
      if (err2 || produce.length === 0) {
        return res.status(404).json({ message: "Produce not found." });
      }

      const newTotal = produce[0].price_per_unit * quantity;

      // Only update if order is still pending
      const checkStatusSql = "SELECT status FROM orders WHERE order_id = ?";
      db.query(checkStatusSql, [orderId], (err3, order) => {
        if (err3 || order.length === 0) {
          return res.status(404).json({ message: "Order not found." });
        }

        if (order[0].status !== "Pending") {
          return res.status(400).json({ message: "Only pending orders can be updated." });
        }

        const updateOrderSql = "UPDATE orders SET total_amount = ? WHERE order_id = ?";
        db.query(updateOrderSql, [newTotal, orderId], (err4) => {
          if (err4) return res.status(500).json({ message: "Failed to update order." });

          const updateItemSql = "UPDATE order_items SET quantity = ?, price = ? WHERE order_id = ? AND produce_id = ?";
          db.query(updateItemSql, [quantity, produce[0].price_per_unit, orderId, produceId], (err5) => {
            if (err5) return res.status(500).json({ message: "Failed to update order item." });

            res.json({ message: "Order updated successfully." });
          });
        });
      });
    });
  });
});

// ✅ Delete Order (only if Pending)
app.delete("/api/orders/:orderId", (req, res) => {
  const orderId = req.params.orderId;

  // Step 1: Check if the order exists and is pending
  db.query("SELECT status FROM orders WHERE order_id = ?", [orderId], (err, rows) => {
    if (err || rows.length === 0) {
      return res.status(404).json({ message: "Order not found." });
    }

    if (rows[0].status !== "Pending") {
      return res.status(400).json({ message: "Only pending orders can be deleted." });
    }

    // Step 2: Delete from order_items
    db.query("DELETE FROM order_items WHERE order_id = ?", [orderId], (err2) => {
      if (err2) return res.status(500).json({ message: "Failed to delete order items." });

      // Step 3: Delete from invoices
      db.query("DELETE FROM invoices WHERE order_id = ?", [orderId], (err3) => {
        if (err3) return res.status(500).json({ message: "Failed to delete invoice." });

        // Step 4: Try deleting from sales — safe if record doesn't exist
        db.query("DELETE FROM sales WHERE order_id = ?", [orderId], (err4) => {
          if (err4) {
            console.warn("No matching sale record found or delete failed (continuing):", err4.message);
          }

          // Step 5: Finally delete the order
          db.query("DELETE FROM orders WHERE order_id = ?", [orderId], (err5) => {
            if (err5) return res.status(500).json({ message: "Failed to delete order." });

            res.json({ message: "✅ Order deleted successfully." });
          });
        });
      });
    });
  });
});



app.get("/api/farmer-notifications/:farmerId", (req, res) => {
  const { farmerId } = req.params;

  db.query(
    "SELECT * FROM farmer_notifications WHERE farmer_id = ? ORDER BY created_at DESC",
    [farmerId],
    (err, results) => {
      if (err) {
        console.error("Error fetching notifications:", err);
        return res.status(500).json({ message: "Error fetching notifications." });
      }
      res.json(results);
    }
  );
});

// 2. POST: Add a new notification (admin or system-generated)
app.post("/api/farmer-notifications", (req, res) => {
  const { farmer_id, message } = req.body;

  if (!farmer_id || !message) {
    return res.status(400).json({ message: "Farmer ID and message are required." });
  }

  db.query(
    "INSERT INTO farmer_notifications (farmer_id, message) VALUES (?, ?)",
    [farmer_id, message],
    (err, result) => {
      if (err) {
        console.error("Error inserting notification:", err);
        return res.status(500).json({ message: "Failed to send notification." });
      }
      res.status(201).json({ message: "Notification sent successfully.", notification_id: result.insertId });
    }
  );
});

// 3. DELETE: Delete a specific notification (optional)
app.delete("/api/farmer-notifications/:notificationId", (req, res) => {
  const { notificationId } = req.params;

  db.query(
    "DELETE FROM farmer_notifications WHERE notification_id = ?",
    [notificationId],
    (err, result) => {
      if (err) {
        console.error("Error deleting notification:", err);
        return res.status(500).json({ message: "Failed to delete notification." });
      }
      res.json({ message: "Notification deleted successfully." });
    }
  );
});

// ✅ Add Payment
app.post("/api/payments", (req, res) => {
  const { order_id, method, transaction_code, amount } = req.body;

  db.query(
    "INSERT INTO payments (order_id, method, transaction_code, amount, paid_at) VALUES (?, ?, ?, ?, NOW())",
    [order_id, method, transaction_code, amount],
    (err) => {
      if (err) {
        console.error("Payment error:", err);
        return res.status(500).json({ message: "Error recording payment." });
      }
      res.status(201).json({ message: "Payment recorded." });
    }
  );
});

// ✅ Create Receipt
app.post("/api/receipts", (req, res) => {
  const { order_id, issued_to, total } = req.body;

  db.query(
    "INSERT INTO receipts (order_id, issued_to, total, issued_at) VALUES (?, ?, ?, NOW())",
    [order_id, issued_to, total],
    (err) => {
      if (err) {
        console.error("Receipt error:", err);
        return res.status(500).json({ message: "Error creating receipt." });
      }
      res.status(201).json({ message: "Receipt created." });
    }
  );
});

app.get("/api/users", (req, res) => {
  const { role } = req.query;

  let sql = "SELECT user_id, name, email, role, phone, location, status, created_at FROM users";
  let params = [];

  if (role) {
    sql += " WHERE role = ?";
    params.push(role);
  }

  db.query(sql, params, (err, results) => {
    if (err) {
      console.error("Users fetch error:", err);
      return res.status(500).json({ message: "Failed to retrieve users." });
    }
    res.json(results);
  });
});

// Get user by ID
app.get("/api/users/:id", (req, res) => {
  const { id } = req.params;
  db.query("SELECT * FROM users WHERE user_id = ?", [id], (err, results) => {
    if (err) return res.status(500).json({ error: "Server error" });
    if (results.length === 0) return res.status(404).json({ error: "User not found" });
    res.json(results[0]);
  });
});

// Update user
app.put("/api/users/:id", (req, res) => {
  const { id } = req.params;
  const { name, email, phone, location, role } = req.body;
  db.query(
    "UPDATE users SET name = ?, email = ?, phone = ?, location = ?, role = ? WHERE user_id = ?",
    [name, email, phone, location, role, id],
    (err) => {
      if (err) return res.status(500).json({ error: "Failed to update" });
      res.json({ message: "User updated" });
    }
  );
});


app.get("/api/orders", (req, res) => {
  const user_id = req.query.user_id;
  const role = req.query.role;

  if (role === "admin") {
    // Admin: view all orders
    const sql = `
      SELECT o.*, u.name AS customer_name, p.name AS product_name, oi.quantity, oi.price AS unit_price
      FROM orders o
      JOIN users u ON o.customer_id = u.user_id
      JOIN order_items oi ON o.order_id = oi.order_id
      JOIN produce p ON oi.produce_id = p.produce_id
      ORDER BY o.created_at DESC
    `;
    db.query(sql, (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    });

  } else if (role === "farmer" && user_id) {
    // Farmer: only their produce orders
    const sql = `
      SELECT o.*, u.name AS customer_name, p.name AS product_name, oi.quantity, oi.price AS unit_price
      FROM orders o
      JOIN users u ON o.customer_id = u.user_id
      JOIN order_items oi ON o.order_id = oi.order_id
      JOIN produce p ON oi.produce_id = p.produce_id
      WHERE p.farmer_id = ?
      ORDER BY o.created_at DESC
    `;
    db.query(sql, [user_id], (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    });

  } else if (role === "customer" && user_id) {
    // Customer: only their own orders
    const sql = `
      SELECT o.*, p.name AS product_name, oi.quantity, oi.price AS unit_price
      FROM orders o
      JOIN order_items oi ON o.order_id = oi.order_id
      JOIN produce p ON oi.produce_id = p.produce_id
      WHERE o.customer_id = ?
      ORDER BY o.created_at DESC
    `;
    db.query(sql, [user_id], (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    });

  } else {
    // ✅ Default: return all orders for internal/admin use when no role provided
    const sql = `
      SELECT o.*, u.name AS customer_name, p.name AS product_name, oi.quantity, oi.price AS unit_price
      FROM orders o
      JOIN users u ON o.customer_id = u.user_id
      JOIN order_items oi ON o.order_id = oi.order_id
      JOIN produce p ON oi.produce_id = p.produce_id
      ORDER BY o.created_at DESC
    `;
    db.query(sql, (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    });
  }
});

// GET invoices (admin gets all, farmer gets only their own)
app.get("/api/invoices", (req, res) => {
  const { user_id, role } = req.query;

  // ✅ Allow admin or generic access
  if (role === "admin" || !role) {
    const sql = `
      SELECT i.invoice_id, i.order_id, i.issued_to, u.name AS customer_name, i.total, i.issued_at
      FROM invoices i
      LEFT JOIN users u ON i.issued_to = u.user_id
      ORDER BY i.issued_at DESC
    `;
    db.query(sql, (err, results) => {
      if (err) {
        console.error("Invoices fetch error:", err);
        return res.status(500).json({ message: "Failed to retrieve invoices." });
      }
      return res.json(results);
    });

  } else if (role === "farmer" && user_id) {
    const sql = `
      SELECT DISTINCT i.invoice_id, i.order_id, i.issued_to, u.name AS customer_name, i.total, i.issued_at
      FROM invoices i
      JOIN order_items oi ON i.order_id = oi.order_id
      JOIN produce p ON oi.produce_id = p.produce_id
      LEFT JOIN users u ON i.issued_to = u.user_id
      WHERE p.farmer_id = ?
      ORDER BY i.issued_at DESC
    `;
    db.query(sql, [user_id], (err, results) => {
      if (err) {
        console.error("Farmer invoice fetch error:", err);
        return res.status(500).json({ message: "Failed to retrieve farmer invoices." });
      }
      return res.json(results);
    });

  } else {
    return res.status(400).json({ message: "Invalid request." });
  }
});



// DELETE invoice by ID
app.delete("/api/invoices/:id", (req, res) => {
  const invoiceId = req.params.id;

  const sql = "DELETE FROM invoices WHERE invoice_id = ?";
  db.query(sql, [invoiceId], (err, result) => {
    if (err) {
      console.error("Invoice delete error:", err);
      return res.status(500).json({ message: "Failed to delete invoice." });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Invoice not found." });
    }

    res.json({ message: "Invoice deleted successfully." });
  });
});


app.get("/api/reports/admin", (req, res) => {
  const sql = `
    SELECT r.receipt_id, r.order_id, r.issued_to, u.name AS customer_name, r.total, r.issued_at
    FROM receipts r
    LEFT JOIN users u ON r.issued_to = u.user_id
    ORDER BY r.issued_at DESC
  `;
  db.query(sql, (err, results) => {
    if (err) {
      console.error("Receipts fetch error:", err);
      return res.status(500).json({ message: "Failed to retrieve receipts." });
    }
    res.json(results);
  });
});

app.get("/api/farmer-notifications/:farmerId/unread-count", (req, res) => {
  const { farmerId } = req.params;

  db.query(
    "SELECT COUNT(*) AS count FROM farmer_notifications WHERE farmer_id = ? AND `read` = 0",
    [farmerId],
    (err, results) => {
      if (err) {
        console.error("Error counting unread notifications:", err);
        return res.status(500).json({ message: "Error counting unread notifications." });
      }
      res.json({ count: results[0].count });
    }
  );
});


app.get("/api/admin/farmer-notifications", (req, res) => {
  db.query(
    `SELECT fn.*, u.name AS farmer_name
     FROM farmer_notifications fn
     JOIN users u ON fn.farmer_id = u.user_id
     ORDER BY fn.created_at DESC`,
    (err, results) => {
      if (err) {
        console.error("Error fetching all notifications:", err);
        return res.status(500).json({ message: "Error fetching notifications." });
      }
      res.json(results);
    }
  );
});

app.put("/api/farmer-notifications/:notificationId/read", (req, res) => {
  const { notificationId } = req.params;

  db.query(
    "UPDATE farmer_notifications SET `read` = 1 WHERE notification_id = ?",
    [notificationId],
    (err) => {
      if (err) {
        console.error("Error marking notification as read:", err);
        return res.status(500).json({ message: "Failed to mark notification as read." });
      }
      res.json({ message: "Notification marked as read." });
    }
  );
});


app.get("/api/reports/farmer/:farmer_id", (req, res) => {
  const farmerId = req.params.farmer_id;

  const sql = `
    SELECT r.receipt_id, r.order_id, r.total, r.issued_at
    FROM receipts r
    JOIN orders o ON r.order_id = o.order_id
    JOIN order_items oi ON o.order_id = oi.order_id
    JOIN produce p ON oi.produce_id = p.produce_id
    WHERE p.farmer_id = ?
    GROUP BY r.receipt_id
    ORDER BY r.issued_at DESC
  `;

  db.query(sql, [farmerId], (err, results) => {
    if (err) {
      console.error("Farmer sales report error:", err);
      return res.status(500).json({ message: "Failed to retrieve sales report." });
    }
    res.json(results);
  });
});

app.get("/api/customer-notifications/:userId", (req, res) => {
  const userId = req.params.userId;

  const query = `
    SELECT notification_id, message, created_at
    FROM farmer_notifications
    WHERE farmer_id = ?
    ORDER BY created_at DESC
  `;

  db.query(query, [userId], (err, results) => {
    if (err) {
      console.error("Notification fetch error:", err);
      return res.status(500).json({ message: "Failed to retrieve notifications." });
    }
    res.json(results);
  });
});


// ✅ Admin: Delete User
app.delete("/api/users/:id", (req, res) => {
  const userId = req.params.id;

  db.query("DELETE FROM users WHERE user_id = ?", [userId], (err, result) => {
    if (err) {
      console.error("Error deleting user:", err);
      return res.status(500).json({ message: "Failed to delete user." });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "User not found." });
    }

    res.json({ message: "User deleted successfully." });
  });
});

// ✅ Admin: Toggle User Status
app.put("/api/users/:id/status", (req, res) => {
  const userId = req.params.id;
  const { status } = req.body;

  if (!['active', 'suspended'].includes(status)) {
    return res.status(400).json({ message: "Invalid status." });
  }

  db.query("UPDATE users SET status = ? WHERE user_id = ?", [status, userId], (err, result) => {
    if (err) {
      console.error("Error updating user status:", err);
      return res.status(500).json({ message: "Failed to update user status." });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "User not found." });
    }

    res.json({ message: "User status updated." });
  });
});

// ✅ Update Order Status (Admin)
app.put("/api/orders/:orderId/status", (req, res) => {
  const orderId = req.params.orderId;
  const { status } = req.body;

  if (!["Pending", "Confirmed", "Delivered"].includes(status)) {
    return res.status(400).json({ message: "Invalid status value." });
  }

  db.query("UPDATE orders SET status = ? WHERE order_id = ?", [status, orderId], (err, result) => {
    if (err) {
      console.error("Error updating order status:", err);
      return res.status(500).json({ message: "Failed to update order status." });
    }

    res.json({ message: "Order status updated successfully." });
  });
});

// ✅ Record a Sale
// ✅ Record a Sale with optional receipt creation
app.post("/api/sales", (req, res) => {
  const {
    farmer_id,
    product_name,
    quantity,
    price,
    buyer,
    total,
    order_id
  } = req.body;

  if (!farmer_id || !product_name || !quantity || !price || !buyer) {
    return res.status(400).json({ message: "Missing sale fields" });
  }

  // Insert sale record
  db.query(
    `INSERT INTO sales (farmer_id, product_name, quantity, price_per_kg, total_amount, buyer_name, sale_date)
     VALUES (?, ?, ?, ?, ?, ?, NOW())`,
    [farmer_id, product_name, quantity, price, total, buyer],
    (err) => {
      if (err) {
        console.error("Error inserting sale:", err);
        return res.status(500).json({ message: "Failed to record sale" });
      }

      // If order_id is provided, add receipt and delete order
      if (order_id) {
        // Get customer ID from orders table
        db.query("SELECT customer_id FROM orders WHERE order_id = ?", [order_id], (err2, rows) => {
          if (err2 || rows.length === 0) {
            console.warn("Order not found for receipt.");
            return res.status(200).json({ message: "Sale recorded (no receipt)" });
          }

          const issued_to = rows[0].customer_id;

          // Insert into receipts table
          db.query(
            `INSERT INTO receipts (order_id, issued_to, total, issued_at)
             VALUES (?, ?, ?, NOW())`,
            [order_id, issued_to, total],
            (err3) => {
              if (err3) {
                console.error("Error creating receipt:", err3);
              }

              // Delete from order_items then order
              db.query("DELETE FROM order_items WHERE order_id = ?", [order_id], () => {
                db.query("DELETE FROM orders WHERE order_id = ?", [order_id], () => {
                  return res.status(201).json({ message: "Sale & receipt recorded successfully" });
                });
              });
            }
          );
        });
      } else {
        return res.status(201).json({ message: "Sale recorded successfully" });
      }
    }
  );
});


// ✅ Fetch All Sales by Farmer
app.get("/api/sales/:farmer_id", (req, res) => {
  const farmerId = req.params.farmer_id;

  db.query(
    `SELECT * FROM sales WHERE user_id = ? ORDER BY sale_date DESC`,
    [farmerId],
    (err, results) => {
      if (err) {
        console.error("Failed to fetch sales:", err);
        return res.status(500).json({ message: "Failed to retrieve sales." });
      }
      res.json(results);
    }
  );
});

app.get("/api/farmer/sales-report", (req, res) => {
  const farmerId = req.query.farmer_id;

  if (!farmerId) {
    return res.status(400).json({ message: "Farmer ID is required" });
  }

  const query = `
    SELECT 
      product_name, quantity, price_per_kg, total_amount, buyer_name, sale_date 
    FROM sales 
    WHERE farmer_id = ?
    ORDER BY sale_date DESC
  `;

  db.query(query, [farmerId], (err, results) => {
    if (err) {
      console.error("Error fetching sales report:", err);
      return res.status(500).json({ message: "Failed to fetch sales report" });
    }

    res.json(results);
  });
});

app.delete("/api/receipts/:id", (req, res) => {
  const id = req.params.id;
  db.query("DELETE FROM receipts WHERE receipt_id = ?", [id], (err, result) => {
    if (err) return res.status(500).json({ message: "Failed to delete receipt" });
    if (result.affectedRows === 0) return res.status(404).json({ message: "Receipt not found" });
    res.json({ message: "Receipt deleted successfully" });
  });
});

app.get("/api/invoices/:order_id", (req, res) => {
  const { order_id } = req.params;

  const query = `
    SELECT * FROM invoices 
    WHERE order_id = ? LIMIT 1
  `;

  db.query(query, [order_id], (err, results) => {
    if (err) {
      console.error("Error fetching invoice:", err);
      return res.status(500).json({ message: "Server error" });
    }
    if (results.length === 0) {
      return res.status(404).json({ message: "Invoice not found" });
    }

    res.json(results[0]);
  });
});
app.delete("/api/invoices/:invoice_id", (req, res) => {
  const { invoice_id } = req.params;

  const query = "DELETE FROM invoices WHERE invoice_id = ?";

  db.query(query, [invoice_id], (err, result) => {
    if (err) {
      console.error("Error deleting invoice:", err);
      return res.status(500).json({ message: "Server error" });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Invoice not found" });
    }

    res.json({ message: "Invoice deleted successfully" });
  });
});

// ✅ Start Server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Server is running on http://localhost:${PORT}`);
});
