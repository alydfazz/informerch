import { NextResponse } from 'next/server';
import pool from '../../../lib/db';

export async function POST(request) {
  try {
    const body = await request.json();
    const { action, role, email, passcode, cust_name, cust_phone, cust_add } = body;

    if (!email || !email.trim()) {
      return NextResponse.json({ error: 'Email wajib diisi' }, { status: 400 });
    }

    const cleanEmail = email.trim();

    // 1. Registrasi Customer Baru
    if (action === 'REGISTER') {
      if (!cust_name || !cust_name.trim()) {
        return NextResponse.json({ error: 'Nama lengkap wajib diisi' }, { status: 400 });
      }
      const [existing] = await pool.query('SELECT cust_id FROM customer WHERE cust_email = ?', [cleanEmail]);
      if (existing.length > 0) {
        return NextResponse.json({ error: 'Email sudah terdaftar, silakan langsung login' }, { status: 400 });
      }

      const [res] = await pool.query(
        'INSERT INTO customer (cust_name, cust_email, cust_phone, cust_add) VALUES (?, ?, ?, ?)',
        [cust_name.trim(), cleanEmail, cust_phone || '', cust_add || '']
      );

      return NextResponse.json({
        user: {
          role: 'CUSTOMER',
          id: res.insertId,
          name: cust_name.trim(),
          email: cleanEmail,
          address: cust_add || '',
        },
      });
    }

    // 2. Login Employee (Pengurus)
    if (role === 'EMPLOYEE') {
      if (passcode !== 'EMPLOYEE2026') {
        return NextResponse.json({ error: 'Kode akses pengurus tidak valid' }, { status: 401 });
      }

      const [rows] = await pool.query(
        'SELECT emp_id, emp_name, emp_email FROM employee WHERE emp_email = ?',
        [cleanEmail]
      );

      if (rows.length === 0) {
        return NextResponse.json({ error: 'Email pengurus tidak terdaftar di database' }, { status: 404 });
      }

      return NextResponse.json({
        user: {
          role: 'EMPLOYEE',
          id: rows[0].emp_id,
          name: rows[0].emp_name,
          email: rows[0].emp_email,
        },
      });
    }

    // 3. Login Customer
    const [rows] = await pool.query(
      'SELECT cust_id, cust_name, cust_email, cust_add FROM customer WHERE cust_email = ?',
      [cleanEmail]
    );

    if (rows.length === 0) {
      return NextResponse.json(
        { error: 'Email customer tidak ditemukan. Silakan daftar akun baru terlebih dahulu.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      user: {
        role: 'CUSTOMER',
        id: rows[0].cust_id,
        name: rows[0].cust_name,
        email: rows[0].cust_email,
        address: rows[0].cust_add || '',
      },
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}