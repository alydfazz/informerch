import { NextResponse } from 'next/server';
import pool from '../../../lib/db';

export async function GET() {
  try {
    const [orders] = await pool.query(`
      SELECT 
        o.*,
        c.cust_name,
        e.emp_name,
        p.pay_sum,
        p.pay_date,
        pm.met_name,
        s.ship_courier,
        s.ship_status,
        s.ship_address,
        s.ship_city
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
      return NextResponse.json({ error: 'Keranjang kosong' }, { status: 400 });
    }

    await connection.beginTransaction();

    // 1. Insert ke tabel orders
    const [orderResult] = await connection.query(
      `INSERT INTO orders (order_type, cust_id, emp_id, order_status)
       VALUES (?, ?, ?, 'DIPROSES')`,
      [
        order_type,
        order_type === 'ONLINE' ? Number(cust_id) : null,
        order_type === 'KASIR' ? Number(emp_id) : null,
      ]
    );
    const orderId = orderResult.insertId;

    let totalAmount = 0;

    // 2. Insert ke order_detail & potong stok di tabel stock
    for (const item of items) {
      const qty = Number(item.qty);
      const price = Number(item.prod_price);
      totalAmount += qty * price;

      await connection.query(
        `INSERT INTO order_detail (order_id, prod_id, od_qty, od_unit_price)
         VALUES (?, ?, ?, ?)`,
        [orderId, Number(item.prod_id), qty, price]
      );

      await connection.query(
        `UPDATE stock SET st_qty = GREATEST(st_qty - ?, 0) WHERE prod_id = ?`,
        [qty, Number(item.prod_id)]
      );
    }

    // 3. Insert ke tabel payment
    // 3. Insert ke tabel payment (dengan kode referensi otomatis)
    const prefixMap = {
      1: 'CASH',
      2: 'TRF',
      3: 'QRIS',
      4: 'EWALLET',
    };
    const prefix = prefixMap[Number(met_id)] || 'PAY';
    const payReference = `${prefix}-${String(orderId).padStart(3, '0')}`;

    await connection.query(
      `INSERT INTO payment (order_id, met_id, pay_sum, pay_status, pay_reference)
       VALUES (?, ?, ?, 'BERHASIL', ?)`,
      [orderId, Number(met_id), totalAmount, payReference]
    );

    // 4. Insert ke shipment jika order ONLINE
    if (order_type === 'ONLINE') {
      await connection.query(
        `INSERT INTO shipment (order_id, ship_courier, ship_address, ship_city, ship_status)
         VALUES (?, ?, ?, ?, 'DIPROSES')`,
        [orderId, ship_courier || 'COD', ship_address || '-', ship_city || 'Purbalingga']
      );
    }

    // 5. Bersihkan keranjang user di database setelah checkout
    const activeRole = order_type === 'ONLINE' ? 'CUSTOMER' : 'EMPLOYEE';
    const activeId = order_type === 'ONLINE' ? cust_id : emp_id;
    if (activeId) {
      await connection.query(
        'DELETE FROM cart_items WHERE user_role = ? AND user_id = ?',
        [activeRole, Number(activeId)]
      );
    }

    await connection.commit();

    return NextResponse.json({
      message: 'Transaksi berhasil',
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
  const connection = await pool.getConnection();
  try {
    const body = await request.json();
    const { order_id, order_status, ship_status } = body;

    if (!order_id) {
      return NextResponse.json({ error: 'ID order wajib disertakan' }, { status: 400 });
    }

    await connection.beginTransaction();

    if (order_status) {
      await connection.query(
        'UPDATE orders SET order_status = ? WHERE order_id = ?',
        [order_status, Number(order_id)]
      );
    }

    if (ship_status) {
      await connection.query(
        'UPDATE shipment SET ship_status = ? WHERE order_id = ?',
        [ship_status, Number(order_id)]
      );
    }

    await connection.commit();
    return NextResponse.json({ message: 'Status berhasil diperbarui' });
  } catch (error) {
    await connection.rollback();
    return NextResponse.json({ error: error.message }, { status: 500 });
  } finally {
    connection.release();
  }
}