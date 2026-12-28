import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { getDashboardPathByRole, type UserRole } from '@/lib/types'

function redirectWithCookies(url: URL, sourceResponse: NextResponse) {
  const redirectResponse = NextResponse.redirect(url)
  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie)
  })
  return redirectResponse
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Webhook payment gateway & endpoint Cron melakukan verifikasi kredensial sendiri
  // (SHA-512 signature_key Midtrans / Bearer CRON_SECRET atau sesi Admin di Route Handler)
  if (
    pathname.startsWith('/api/webhooks/') ||
    pathname.startsWith('/api/cron/')
  ) {
    return NextResponse.next()
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  // Hindari crash jika variabel lingkungan belum diisi saat setup awal
  if (!supabaseUrl || !supabaseAnonKey) {
    if (pathname !== '/login') {
      const loginUrl = request.nextUrl.clone()
      loginUrl.pathname = '/login'
      return NextResponse.redirect(loginUrl)
    }
    return NextResponse.next()
  }

  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        )
        supabaseResponse = NextResponse.next({
          request,
        })
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        )
      },
    },
  })

  // PENTING: Selalu gunakan getUser() di server/middleware untuk validasi JWT yang aman
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const isLoginRoute = pathname === '/login'
  const isChangePasswordRoute = pathname === '/change-password'

  // 1. Paksa user yang belum login ke /login (untuk rute API kembalikan 401 JSON)
  if (!user) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (!isLoginRoute) {
      const loginUrl = request.nextUrl.clone()
      loginUrl.pathname = '/login'
      loginUrl.search = ''
      return redirectWithCookies(loginUrl, supabaseResponse)
    }
    return supabaseResponse
  }

  // Ambil profil user untuk mengecek role, status aktif, dan must_change_password
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, must_change_password, is_active')
    .eq('id', user.id)
    .single()

  // Jika profil tidak ditemukan atau akun dinonaktifkan
  if (!profile || !profile.is_active) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Account inactive' }, { status: 403 })
    }
    if (!isLoginRoute) {
      const loginUrl = request.nextUrl.clone()
      loginUrl.pathname = '/login'
      loginUrl.searchParams.set('error', 'inactive')
      return redirectWithCookies(loginUrl, supabaseResponse)
    }
    return supabaseResponse
  }

  const role = profile.role as UserRole
  const dashboardPath = getDashboardPathByRole(role)

  // 2. Paksa ganti password saat login pertama jika must_change_password === true
  if (profile.must_change_password) {
    if (!isChangePasswordRoute) {
      const changePasswordUrl = request.nextUrl.clone()
      changePasswordUrl.pathname = '/change-password'
      changePasswordUrl.search = ''
      return redirectWithCookies(changePasswordUrl, supabaseResponse)
    }
    return supabaseResponse
  }

  // Jika sudah ganti password, arahkan dari /, /login, atau /change-password ke dashboard role
  if (pathname === '/' || isLoginRoute || isChangePasswordRoute) {
    const targetUrl = request.nextUrl.clone()
    targetUrl.pathname = dashboardPath
    targetUrl.search = ''
    return redirectWithCookies(targetUrl, supabaseResponse)
  }

  // 3. Proteksi rute berdasarkan role:
  //    - /admin/*   khusus ADMIN
  //    - /manager/* khusus ADMIN & MANAGER
  //    - /tenant/*  khusus TENANT
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/')
  const isManagerRoute =
    pathname === '/manager' || pathname.startsWith('/manager/')
  const isTenantRoute =
    pathname === '/tenant' || pathname.startsWith('/tenant/')

  if (isAdminRoute && role !== 'ADMIN') {
    const targetUrl = request.nextUrl.clone()
    targetUrl.pathname = dashboardPath
    targetUrl.search = ''
    return redirectWithCookies(targetUrl, supabaseResponse)
  }

  if (isManagerRoute && role !== 'ADMIN' && role !== 'MANAGER') {
    const targetUrl = request.nextUrl.clone()
    targetUrl.pathname = dashboardPath
    targetUrl.search = ''
    return redirectWithCookies(targetUrl, supabaseResponse)
  }

  if (isTenantRoute && role !== 'TENANT') {
    const targetUrl = request.nextUrl.clone()
    targetUrl.pathname = dashboardPath
    targetUrl.search = ''
    return redirectWithCookies(targetUrl, supabaseResponse)
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    /*
     * Cocokkan semua rute kecuali:
     * - api/webhooks/* dan api/cron/* (dikecualikan sepenuhnya dari middleware auth/redirect)
     * - _next/static (file statis)
     * - _next/image (optimasi gambar)
     * - favicon.ico, manifest.webmanifest, ikon PWA, dan file aset gambar
     */
    '/((?!api/webhooks|api/cron|_next/static|_next/image|favicon.ico|manifest\\.webmanifest|icons/.*|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
