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
        COALESCE(s.st_qty, 0) AS st_qty,
        COALESCE(s.st_min, 5) AS st_min
      FROM product p
      LEFT JOIN category c ON p.cat_id = c.cat_id
      LEFT JOIN stock s ON p.prod_id = s.prod_id
      ORDER BY p.prod_id ASC
    `);
    return NextResponse.json({ products });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  const connection = await pool.getConnection();
  try {
    const body = await request.json();
    const { cat_id, prod_name, prod_desc, prod_price, st_qty, st_min } = body;

    if (!prod_name || !cat_id) {
      return NextResponse.json({ error: 'Nama produk dan kategori wajib diisi' }, { status: 400 });
    }

    await connection.beginTransaction();

    const [result] = await connection.query(
      `INSERT INTO product (cat_id, prod_name, prod_desc, prod_price)
       VALUES (?, ?, ?, ?)`,
      [Number(cat_id), prod_name, prod_desc || null, Number(prod_price || 0)]
    );
    const prodId = result.insertId;

    await connection.query(
      `INSERT INTO stock (prod_id, st_qty, st_min)
       VALUES (?, ?, ?)`,
      [prodId, Number(st_qty || 0), Number(st_min || 5)]
    );

    await connection.commit();
    return NextResponse.json({ message: 'Produk berhasil ditambahkan', prod_id: prodId });
  } catch (error) {
    await connection.rollback();
    return NextResponse.json({ error: error.message }, { status: 500 });
  } finally {
    connection.release();
  }
}

export async function PUT(request) {
  const connection = await pool.getConnection();
  try {
    const body = await request.json();
    const { prod_id, cat_id, prod_name, prod_desc, prod_price, st_qty, st_min } = body;

    if (!prod_id) {
      return NextResponse.json({ error: 'ID produk wajib disertakan' }, { status: 400 });
    }

    await connection.beginTransaction();

    await connection.query(
      `UPDATE product 
       SET cat_id = ?, prod_name = ?, prod_desc = ?, prod_price = ?
       WHERE prod_id = ?`,
      [Number(cat_id), prod_name, prod_desc || null, Number(prod_price), Number(prod_id)]
    );

    await connection.query(
      `INSERT INTO stock (prod_id, st_qty, st_min)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE st_qty = VALUES(st_qty), st_min = VALUES(st_min)`,
      [Number(prod_id), Number(st_qty || 0), Number(st_min || 5)]
    );

    await connection.commit();
    return NextResponse.json({ message: 'Produk berhasil diperbarui' });
  } catch (error) {
    await connection.rollback();
    return NextResponse.json({ error: error.message }, { status: 500 });
  } finally {
    connection.release();
  }
}

export async function DELETE(request) {
  const connection = await pool.getConnection();
  try {
    const { searchParams } = new URL(request.url);
    let prodId = searchParams.get('prod_id') || searchParams.get('id');

    // Antisipasi jika frontend mengirim prod_id lewat body JSON, bukan query param
    if (!prodId) {
      try {
        const body = await request.json();
        prodId = body?.prod_id || body?.id;
      } catch {
        // Abaikan jika body kosong
      }
    }

    if (!prodId) {
      return NextResponse.json({ error: 'ID produk wajib disertakan' }, { status: 400 });
    }

    await connection.beginTransaction();

    await connection.query('DELETE FROM stock WHERE prod_id = ?', [Number(prodId)]);
    await connection.query('DELETE FROM product WHERE prod_id = ?', [Number(prodId)]);

    await connection.commit();
    return NextResponse.json({ message: 'Produk berhasil dihapus' });
  } catch (error) {
    await connection.rollback();
    if (error.errno === 1451 || error.code === 'ER_ROW_IS_REFERENCED_2') {
      return NextResponse.json(
        { error: 'Produk tidak dapat dihapus karena sudah pernah masuk dalam riwayat transaksi.' },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  } finally {
    connection.release();
  }
}