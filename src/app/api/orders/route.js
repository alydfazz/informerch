import { NextResponse } from 'next/server';
import pool from '../../../lib/db';

export async function GET() {
  try {
    const [orders] = await pool.query(`
      SELECT 
        o.order_id,
        o.cust_id,
        o.order_type,
        o.order_status,
        c.cust_name,
        e.emp_name,
        pm.met_name,
        p.pay_sum,
        s.ship_courier,
        s.ship_status
      FROM orders o
      LEFT JOIN customer c ON o.cust_id = c.cust_id
      LEFT JOIN employee e ON o.emp_id = e.emp_id
      LEFT JOIN payment p ON o.order_id = p.order_id
      LEFT JOIN payment_method pm ON p.met_id = pm.met_id
      LEFT JOIN shipment s ON o.order_id = s.order_id
      ORDER BY o.order_id DESC
    `);

    return NextResponse.json({ orders });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  const connection = await pool.getConnection();
  try {
    const body = await request.json();
    const {
      order_type,
      cust_id,
      emp_id,
      met_id,
      items,
      ship_courier,
      ship_address,
      ship_city,
    } = body;

    if (!items || items.length === 0) {
      return NextResponse.json({ error: 'Keranjang belanja masih kosong' }, { status: 400 });
    }

    await connection.beginTransaction();

    // 1. Insert ke tabel orders
    const [orderResult] = await connection.query(
      `INSERT INTO orders (cust_id, emp_id, order_type, order_status)
       VALUES (?, ?, ?, 'PAID')`,
      [
        order_type === 'ONLINE' ? cust_id : null,
        order_type === 'KASIR' ? emp_id : null,
        order_type,
      ]
    );
    const orderId = orderResult.insertId;

    // 2. Insert ke order_detail & kurangi stok
    let totalAmount = 0;
    for (const item of items) {
      const subtotal = Number(item.prod_price) * Number(item.qty);
      totalAmount += subtotal;

      await connection.query(
        `INSERT INTO order_detail (order_id, prod_id, qty, unit_price)
         VALUES (?, ?, ?, ?)`,
        [orderId, item.prod_id, item.qty, item.prod_price]
      );

      await connection.query(
        `UPDATE stock SET st_qty = GREATEST(st_qty - ?, 0) WHERE prod_id = ?`,
        [item.qty, item.prod_id]
      );
    }

    // 3. Insert ke tabel payment
    await connection.query(
      `INSERT INTO payment (order_id, met_id, pay_sum, pay_status)
       VALUES (?, ?, ?, 'SUCCESS')`,
      [orderId, met_id, totalAmount]
    );

    // 4. Jika ONLINE, insert ke tabel shipment
    if (order_type === 'ONLINE') {
      await connection.query(
        `INSERT INTO shipment (order_id, ship_courier, ship_address, ship_city, ship_status)
         VALUES (?, ?, ?, ?, 'PROCESSED')`,
        [orderId, ship_courier || 'COD', ship_address || '-', ship_city || 'Purbalingga']
      );
    }

    await connection.commit();

    return NextResponse.json({
      message: 'Transaksi berhasil disimpan',
      order_id: orderId,
      total: totalAmount,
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
    const { order_id, order_status, ship_status } = body;

    if (!order_id) {
      return NextResponse.json({ error: 'Order ID wajib disertakan' }, { status: 400 });
    }

    if (order_status) {
      await pool.query(
        'UPDATE orders SET order_status = ? WHERE order_id = ?',
        [order_status, order_id]
      );
    }

    if (ship_status) {
      await pool.query(
        'UPDATE shipment SET ship_status = ? WHERE order_id = ?',
        [ship_status, order_id]
      );
    }

    return NextResponse.json({ message: 'Status pesanan berhasil diperbarui' });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}