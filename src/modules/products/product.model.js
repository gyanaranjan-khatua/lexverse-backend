
import pool from "../../config/db.js";

// Get all products
export const getAllProducts = async () => {
  const [rows] = await pool.execute(
    "SELECT * FROM products ORDER BY created_at DESC"
  );

  return rows;
};

// Get product by ID
export const getProductById = async (id) => {
  const [rows] = await pool.execute(
    "SELECT * FROM products WHERE id = ?",
    [id]
  );

  return rows[0];
};

// Create product
// Create product
// Create product
export const createProduct = async (data) => {
  const {
    product_name,
    pack_size_grams,
    image,
    quantity,
    price,
    availability,
  } = data;

  const [result] = await pool.execute(
    `INSERT INTO products
     (product_name, pack_size_grams, image, quantity, price, currency, availability)
     VALUES (?, ?, ?, ?, ?, 'USD', ?)`,
    [
      product_name,
      pack_size_grams,
      image || null,
      quantity,
      price,
      availability,
    ]
  );

  return getProductById(result.insertId);
};

// Update product
// Update product
export const updateProduct = async (id, data) => {
  const {
    product_name,
    pack_size_grams,
    image,
    quantity,
    price,
    availability,
  } = data;

  await pool.execute(
    `UPDATE products SET
     product_name = ?,
     pack_size_grams = ?,
     image = ?,
     quantity = ?,
     price = ?,
     currency = 'USD',
     availability = ?
     WHERE id = ?`,
    [
      product_name,
      pack_size_grams,
      image || null,
      quantity,
      price,
      availability,
      id,
    ]
  );

  return getProductById(id);
};

// Delete product
export const deleteProduct = async (id) => {
  const [result] = await pool.execute(
    "DELETE FROM products WHERE id = ?",
    [id]
  );

  return result.affectedRows > 0;
};
