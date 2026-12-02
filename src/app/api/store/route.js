import { NextResponse } from 'next/server';
import pool from '../../../lib/db';

export async function GET() {
  try {
    const [products] = await pool.query(`
      SELECT 
        p.prod_id,
        p.cat_id,
        c.cat_name,
        p.prod_name,
        p.prod_desc,
        p.prod_price,
        COALESCE(s.st_qty, 0) AS st_qty
      FROM product p
      LEFT JOIN category c ON p.cat_id = c.cat_id
      LEFT JOIN stock s ON p.prod_id = s.prod_id
      ORDER BY p.prod_id ASC
    `);

    const [categories] = await pool.query('SELECT * FROM category ORDER BY cat_id ASC');
    const [paymentMethods] = await pool.query('SELECT * FROM payment_method ORDER BY met_id ASC');

    return NextResponse.json({
      products,
      categories,
      paymentMethods,
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  const connection = await pool.getConnection();
  try {
    const body = await request.json();
    const { cat_id, prod_name, prod_desc, prod_price, st_qty } = body;

    if (!prod_name || prod_price === undefined) {
      return NextResponse.json({ error: 'Nama produk dan harga wajib diisi' }, { status: 400 });
    }

    await connection.beginTransaction();

    const [prodResult] = await connection.query(
      `INSERT INTO product (cat_id, prod_name, prod_desc, prod_price)
       VALUES (?, ?, ?, ?)`,
      [cat_id, prod_name, prod_desc || '', Number(prod_price)]
    );
    const prodId = prodResult.insertId;

    await connection.query(
      `INSERT INTO stock (prod_id, st_qty) VALUES (?, ?)`,
      [prodId, Number(st_qty || 0)]
    );

    await connection.commit();

    return NextResponse.json({
      message: 'Produk berhasil ditambahkan',
      prod_id: prodId,
    });
  } catch (error) {
    await connection.rollback();
    return NextResponse.json({ error: error.message }, { status: 500 });
  } finally {
    connection.release();
  }
}

export async function PATCH(request) {
  try {
    const body = await request.json();
    const { prod_id, st_qty } = body;

    if (!prod_id || st_qty === undefined) {
      return NextResponse.json({ error: 'Data produk atau stok tidak lengkap' }, { status: 400 });
    }

    const [result] = await pool.query(
      'UPDATE stock SET st_qty = ? WHERE prod_id = ?',
      [Number(st_qty), prod_id]
    );

    if (result.affectedRows === 0) {
      await pool.query(
        'INSERT INTO stock (prod_id, st_qty) VALUES (?, ?)',
        [prod_id, Number(st_qty)]
      );
    }

    return NextResponse.json({ message: 'Stok berhasil diperbarui' });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}