import { NextResponse } from 'next/server';
import pool from '../../../lib/db';

// Ambil isi keranjang user dari database TiDB Cloud
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const user_role = searchParams.get('user_role');
    const user_id = searchParams.get('user_id');

    if (!user_role || !user_id) {
      return NextResponse.json({ items: [] });
    }

    const [rows] = await pool.query(
      `SELECT 
         c.prod_id,
         c.qty,
         p.prod_name,
         p.prod_price,
         p.cat_id,
         COALESCE(s.st_qty, 0) AS st_qty
       FROM cart_items c
       JOIN product p ON c.prod_id = p.prod_id
       LEFT JOIN stock s ON p.prod_id = s.prod_id
       WHERE c.user_role = ? AND c.user_id = ?
       ORDER BY c.cart_id ASC`,
      [user_role, Number(user_id)]
    );

    return NextResponse.json({ items: rows });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// Tambah atau update jumlah item keranjang langsung ke database
export async function POST(request) {
  try {
    const body = await request.json();
    const { user_role, user_id, prod_id, qty } = body;

    if (!user_role || !user_id || !prod_id) {
      return NextResponse.json({ error: 'Data keranjang tidak lengkap' }, { status: 400 });
    }

    if (Number(qty) <= 0) {
      await pool.query(
        'DELETE FROM cart_items WHERE user_role = ? AND user_id = ? AND prod_id = ?',
        [user_role, Number(user_id), Number(prod_id)]
      );
    } else {
      await pool.query(
        `INSERT INTO cart_items (user_role, user_id, prod_id, qty)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE qty = VALUES(qty)`,
        [user_role, Number(user_id), Number(prod_id), Number(qty)]
      );
    }

    return NextResponse.json({ message: 'Keranjang tersimpan ke database' });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// Kosongkan keranjang user setelah checkout
export async function DELETE(request) {
  try {
    const { searchParams } = new URL(request.url);
    const user_role = searchParams.get('user_role');
    const user_id = searchParams.get('user_id');

    if (user_role && user_id) {
      await pool.query(
        'DELETE FROM cart_items WHERE user_role = ? AND user_id = ?',
        [user_role, Number(user_id)]
      );
    }

    return NextResponse.json({ message: 'Keranjang dibersihkan' });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}