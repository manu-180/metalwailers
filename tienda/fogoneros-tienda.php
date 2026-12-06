<?php
// Vive como snippet de Code Snippets en fogonerosmw.com.ar (sin el "<?php" de arriba).
// Se publica con tienda/publicar.mjs. Apagar el snippet devuelve la web vieja entera.

if (!defined('ABSPATH')) return;

defined('FMW_PUBLICO') || define('FMW_PUBLICO', true);
defined('FMW_WA') || define('FMW_WA', '5491171070390');
defined('FMW_ATTR') || define('FMW_ATTR', 'pa_metodos-de-pago');
defined('FMW_MAPS') || define('FMW_MAPS', 'https://www.google.com/maps/search/?api=1&query=Altos+del+Encuentro+Mall+Av.+Juan+Domingo+Peron+4175+Benavidez');
defined('FMW_IG') || define('FMW_IG', 'https://www.instagram.com/fogonerosmw/');

function fmw_on() {
	static $on = null;
	if ($on !== null) return $on;
	if (is_admin() && !wp_doing_ajax()) return $on = false;
	if (isset($_GET['fmw']) && $_GET['fmw'] === '0' && current_user_can('manage_options')) return $on = false;
	return $on = (FMW_PUBLICO || current_user_can('manage_options'));
}

function fmw_img_base() {
	return content_url('uploads/2026/12/');
}

// Recortes de estudio sin fondo: las fotos principales de varios productos son flyers con precios
// que quedan viejos apenas cambia un precio, por eso la tarjeta usa el render limpio.
function fmw_recorte($id) {
	$hay = [5120, 5104, 5063, 4631, 4619, 4607, 4595, 4583, 4571, 4559, 4501, 4489, 4477, 4465];
	return in_array((int) $id, $hay, true) ? fmw_img_base() . 'p-' . (int) $id . '.webp' : '';
}

function fmw_es_flyer($url) {
	return (bool) preg_match('~/img-(10|16|19|35|44|48|52|53|62|67|74|76)(-[\dx]+|-scaled)*\.~', (string) $url);
}

function fmw_m($n) {
	return '$' . number_format((float) round($n), 0, ',', '.');
}

function fmw_wa($texto) {
	return 'https://wa.me/' . FMW_WA . '?text=' . rawurlencode('Vengo de la web. ' . $texto);
}

function fmw_tipo_pago($nombre) {
	$s = function_exists('mb_strtolower') ? mb_strtolower((string) $nombre) : strtolower((string) $nombre);
	if (preg_match('/(\d+)\s*cuotas/', $s, $m)) {
		$n = (int) $m[1];
		return ['tipo' => 'cuotas', 'n' => $n, 'sin_interes' => strpos($s, 'sin inter') !== false, 'orden' => 10 + $n];
	}
	if (strpos($s, 'transfer') !== false) return ['tipo' => 'transferencia', 'orden' => 1];
	if (strpos($s, 'efectivo') !== false) return ['tipo' => 'efectivo', 'orden' => 2];
	if (strpos($s, 'consultar') !== false) return ['tipo' => 'consultar', 'orden' => 99];
	return null;
}

function fmw_texto_pago($o, $total) {
	if (!$o) return '';
	if ($o['tipo'] === 'transferencia') return 'Transferencia';
	if ($o['tipo'] === 'efectivo') return 'Efectivo en el showroom';
	if ($o['tipo'] === 'cuotas') {
		return $o['n'] . ' cuotas ' . ($o['sin_interes'] ? 'sin interés' : 'fijas') . ' de ' . fmw_m($total / max(1, $o['n']));
	}
	return 'A consultar';
}

function fmw_pagos($product) {
	static $cache = [];
	if (!$product || !is_a($product, 'WC_Product') || !$product->is_type('variable')) return null;
	$id = $product->get_id();
	if (isset($cache[$id])) return $cache[$id];
	$ops = [];
	foreach ($product->get_children() as $vid) {
		$v = wc_get_product($vid);
		if (!$v || $v->get_status() !== 'publish') continue;
		$attrs = $v->get_attributes();
		$slug = isset($attrs[FMW_ATTR]) ? $attrs[FMW_ATTR] : '';
		$term = $slug ? get_term_by('slug', $slug, FMW_ATTR) : null;
		$nombre = $term ? $term->name : $slug;
		$o = fmw_tipo_pago($nombre);
		if (!$o || $o['tipo'] === 'consultar') continue;
		$total = (float) $v->get_price();
		if ($total <= 0 || !$v->is_purchasable() || !$v->is_in_stock()) continue;
		$o['vid'] = $vid;
		$o['slug'] = $slug;
		$o['total'] = $total;
		$o['cuota'] = $o['tipo'] === 'cuotas' ? $total / $o['n'] : $total;
		$ops[] = $o;
	}
	usort($ops, function ($a, $b) { return $a['orden'] - $b['orden']; });
	$contado = null;
	$max = null;
	foreach ($ops as $o) {
		if (in_array($o['tipo'], ['transferencia', 'efectivo'], true)) $contado = $contado === null ? $o['total'] : min($contado, $o['total']);
		if ($o['tipo'] === 'cuotas' && (!$max || $o['n'] > $max['n'])) $max = $o;
	}
	return $cache[$id] = ['ops' => $ops, 'contado' => $contado, 'max' => $max];
}

function fmw_partes_nombre($nombre) {
	$p = preg_split('/\s+[–-]\s+/u', $nombre, 2);
	return [trim($p[0]), isset($p[1]) ? trim($p[1]) : ''];
}

function fmw_precio_bloque($product, $grande = false) {
	$pg = fmw_pagos($product);
	if (!$pg || !$pg['ops']) return '<span class="fmw-precio"><b>Consultar precio</b></span>';
	$h = '<span class="fmw-precio' . ($grande ? ' fmw-precio--g' : '') . '">';
	if ($pg['contado'] !== null) {
		$h .= '<b>' . fmw_m($pg['contado']) . '</b><em>transferencia o efectivo</em>';
		if ($pg['max']) $h .= '<small>o ' . $pg['max']['n'] . ' cuotas fijas de ' . fmw_m($pg['max']['cuota']) . '</small>';
	} elseif ($pg['max']) {
		$h .= '<b>' . $pg['max']['n'] . ' × ' . fmw_m($pg['max']['cuota']) . '</b><em>cuotas fijas con Mercado Pago</em>';
	}
	return $h . '</span>';
}

function fmw_icono($n) {
	$p = [
		'carrito' => '<path d="M6 7h15l-1.5 8.5a2 2 0 0 1-2 1.5H9a2 2 0 0 1-2-1.6L5 3H2"/><circle cx="9.5" cy="20.5" r="1.2"/><circle cx="17.5" cy="20.5" r="1.2"/>',
		'menu' => '<path d="M4 7h16M4 12h16M4 17h10"/>',
		'cerrar' => '<path d="M6 6l12 12M18 6L6 18"/>',
		'flecha' => '<path d="M5 12h14M13 6l6 6-6 6"/>',
		'escudo' => '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
		'camion' => '<path d="M3 6h11v10H3zM14 9h4l3 3.5V16h-7z"/><circle cx="7" cy="18" r="1.8"/><circle cx="17.5" cy="18" r="1.8"/>',
		'llama' => '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5.3 1.6 1.2 2.5 2 2.8C10.5 9 11 5.5 12 3z"/>',
		'capas' => '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
		'pin' => '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
		'reloj' => '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
		'tarjeta' => '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>',
		'banco' => '<path d="M3 9.5L12 4l9 5.5M5 10v7M9.5 10v7M14.5 10v7M19 10v7M3 20h18"/>',
		'billete' => '<rect x="2.5" y="6.5" width="19" height="11" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 10v4M18 10v4"/>',
		'check' => '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
		'regalo' => '<rect x="3.5" y="8.5" width="17" height="4" rx="1"/><path d="M5 12.5v8h14v-8M12 8.5v12M12 8.5c-1.5-3.5-5.5-4-5.5-1.5 0 1.5 3 1.5 5.5 1.5zM12 8.5c1.5-3.5 5.5-4 5.5-1.5 0 1.5-3 1.5-5.5 1.5z"/>',
		'personas' => '<circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9" r="2.3"/><path d="M15.5 14.2A4.5 4.5 0 0 1 21 19"/>',
		'ig' => '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="3.8"/><circle cx="17.2" cy="6.8" r=".6"/>',
	];
	if ($n === 'wa') {
		return '<svg class="fmw-i" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.2A9.7 9.7 0 0 0 3.6 16.7L2.3 21.7l5.1-1.3A9.7 9.7 0 1 0 12 2.2zm0 17.7c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 19.9zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6c.1.2 1.7 2.6 4.1 3.6 1.5.7 2.1.7 2.9.6.5-.1 1.4-.6 1.6-1.1.2-.6.2-1 .1-1.1l-.3-.2z"/></svg>';
	}
	return '<svg class="fmw-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . (isset($p[$n]) ? $p[$n] : '') . '</svg>';
}

function fmw_url_catalogo($cat = '') {
	$base = home_url('/catalogo/');
	return $cat ? add_query_arg('ver', $cat, $base) : $base;
}

/* ---------- Qué páginas toma la tienda nueva ---------- */

function fmw_vista() {
	if (!function_exists('WC')) return '';
	if (is_front_page()) return 'inicio';
	if (is_product()) return 'producto';
	if (is_shop() || is_product_taxonomy() || is_page(['catalogo', 'tienda', 'shop'])) return 'catalogo';
	if (is_cart()) return 'carrito';
	if (is_checkout()) return 'checkout';
	if (is_account_page()) return 'cuenta';
	if (is_page('contacto')) return 'contacto';
	if (is_page('sobrenosotros')) return 'nosotros';
	return '';
}

add_action('template_redirect', function () {
	if (!fmw_on()) return;
	$v = fmw_vista();
	if (!$v) return;
	if ($v === 'carrito' && WC()->cart && WC()->cart->is_empty() === false && isset($_GET['fmw_pagar'])) {
		wp_safe_redirect(wc_get_checkout_url());
		exit;
	}
	fmw_pagina($v);
	exit;
}, 999);

add_action('wp_enqueue_scripts', function () {
	if (!fmw_on() || !fmw_vista()) return;
	$v = fmw_vista();
	$fuera = '/^(elementor|hello|e-|swiper|widget-|wpr|royal|font-awesome|elementor-icons|joinchat|eael)/';
	foreach (wp_styles()->queue as $h) {
		if (preg_match($fuera, $h)) wp_dequeue_style($h);
		if (in_array($v, ['inicio', 'catalogo', 'producto', 'contacto', 'nosotros'], true) && strpos($h, 'woocommerce') === 0) wp_dequeue_style($h);
	}
	foreach (wp_scripts()->queue as $h) {
		if (preg_match('/^(elementor|wpr|royal|swiper|joinchat|eael)/', $h)) wp_dequeue_script($h);
	}
}, 9999);

add_action('wp_head', function () {
	if (!fmw_on() || !fmw_vista()) return;
	echo '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>';
	echo '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;800;900&family=Figtree:wght@400;500;600;700&display=swap">';
	echo '<meta name="theme-color" content="#14110f">';
	echo '<style id="fmw-css">' . fmw_css() . '</style>';
}, 999);

function fmw_titulo_doc($v) {
	$t = ['inicio' => 'Fogoneros MW · Fogoneros de hierro hechos por nosotros', 'catalogo' => 'Catálogo · Fogoneros MW', 'carrito' => 'Tu carrito · Fogoneros MW', 'checkout' => 'Finalizar compra · Fogoneros MW', 'cuenta' => 'Mi cuenta · Fogoneros MW', 'contacto' => 'Showroom y contacto · Fogoneros MW', 'nosotros' => 'Quiénes somos · Fogoneros MW'];
	return isset($t[$v]) ? $t[$v] : '';
}

add_filter('pre_get_document_title', function ($t) {
	if (!fmw_on()) return $t;
	$v = fmw_vista();
	if ($v === 'producto') return fmw_partes_nombre(get_the_title())[0] . ' · Fogoneros MW';
	$x = fmw_titulo_doc($v);
	return $x ?: $t;
}, 99);

function fmw_pagina($v) {
	global $post;
	if ($v === 'producto') {
		global $product;
		$product = wc_get_product(get_queried_object_id());
	}
	?><!doctype html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo('charset'); ?>">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<?php wp_head(); ?>
</head>
<body <?php body_class('fmw fmw-v-' . $v); ?>>
<?php wp_body_open(); ?>
<a class="fmw-saltar" href="#fmw-main">Ir al contenido</a>
<?php fmw_header($v); ?>
<main id="fmw-main">
<?php
	switch ($v) {
		case 'inicio': fmw_inicio(); break;
		case 'catalogo': fmw_catalogo(); break;
		case 'producto': fmw_producto(); break;
		case 'carrito': fmw_envoltura('Tu carrito', '[woocommerce_cart]', 'carrito'); break;
		case 'checkout': fmw_envoltura(is_wc_endpoint_url('order-received') ? '' : 'Finalizar compra', '[woocommerce_checkout]', 'checkout'); break;
		case 'cuenta': fmw_envoltura('Mi cuenta', '[woocommerce_my_account]', 'cuenta'); break;
		case 'contacto': fmw_contacto(); break;
		case 'nosotros': fmw_nosotros(); break;
	}
?>
</main>
<?php fmw_footer(); fmw_fab($v); ?>
<script id="fmw-js"><?php echo fmw_js(); ?></script>
<?php wp_footer(); ?>
</body>
</html><?php
}

/* ---------- Encabezado y pie ---------- */

function fmw_cart_count() {
	return (function_exists('WC') && WC()->cart) ? (int) WC()->cart->get_cart_contents_count() : 0;
}

add_filter('woocommerce_add_to_cart_fragments', function ($f) {
	$n = fmw_cart_count();
	$f['span.fmw-cnum'] = '<span class="fmw-cnum' . ($n ? '' : ' is-0') . '">' . $n . '</span>';
	return $f;
});

function fmw_header($v) {
	$logo = content_url('uploads/2025/07/Logo-Horizontal-768x229-1.png');
	$n = fmw_cart_count();
	$links = [
		['Catálogo', fmw_url_catalogo(), $v === 'catalogo' || $v === 'producto'],
		['Cómo comprar', home_url('/#como-comprar'), false],
		['Showroom', home_url('/contacto/'), $v === 'contacto'],
		['Quiénes somos', home_url('/sobrenosotros/'), $v === 'nosotros'],
	];
	?>
<header class="fmw-top<?php echo $v === 'inicio' ? ' fmw-top--sobre' : ''; ?>" data-top>
	<div class="fmw-top__in">
		<a class="fmw-logo" href="<?php echo esc_url(home_url('/')); ?>" aria-label="Fogoneros MW, inicio"><img src="<?php echo esc_url($logo); ?>" alt="Fogoneros MW" width="168" height="50"></a>
		<nav class="fmw-nav" aria-label="Principal">
			<?php foreach ($links as $l) : ?><a href="<?php echo esc_url($l[1]); ?>"<?php echo $l[2] ? ' aria-current="page"' : ''; ?>><?php echo esc_html($l[0]); ?></a><?php endforeach; ?>
		</nav>
		<div class="fmw-top__acc">
			<a class="fmw-top__wa" href="<?php echo esc_url(fmw_wa('Quiero hacer una consulta.')); ?>" target="_blank" rel="noopener"><?php echo fmw_icono('wa'); ?><span>11 7107-0390</span></a>
			<a class="fmw-cart" href="<?php echo esc_url(wc_get_cart_url()); ?>" aria-label="Carrito"><?php echo fmw_icono('carrito'); ?><span class="fmw-cnum<?php echo $n ? '' : ' is-0'; ?>"><?php echo $n; ?></span></a>
			<button class="fmw-burger" type="button" aria-label="Abrir menú" aria-expanded="false" data-burger><?php echo fmw_icono('menu'); ?></button>
		</div>
	</div>
	<div class="fmw-sheet" data-sheet hidden>
		<?php foreach ($links as $l) : ?><a href="<?php echo esc_url($l[1]); ?>"><?php echo esc_html($l[0]); ?><?php echo fmw_icono('flecha'); ?></a><?php endforeach; ?>
		<a class="fmw-btn fmw-btn--wa" href="<?php echo esc_url(fmw_wa('Quiero hacer una consulta.')); ?>" target="_blank" rel="noopener"><?php echo fmw_icono('wa'); ?>Escribinos por WhatsApp</a>
	</div>
</header>
<?php
}

function fmw_footer() {
	$logo = content_url('uploads/2025/07/Logo-Horizontal-768x229-1.png');
	?>
<footer class="fmw-pie" data-pie>
	<div class="fmw-wrap fmw-pie__grid">
		<div>
			<img class="fmw-pie__logo" src="<?php echo esc_url($logo); ?>" alt="Fogoneros MW" width="190" height="57" loading="lazy">
			<p class="fmw-pie__lema">Fogoneros de hierro hechos por nosotros, en Buenos Aires.</p>
		</div>
		<div>
			<h3>Showroom</h3>
			<p>Altos del Encuentro Mall<br>Av. Gral. Juan Domingo Perón 4175<br>Benavídez, Buenos Aires</p>
			<a class="fmw-link" href="<?php echo esc_url(FMW_MAPS); ?>" target="_blank" rel="noopener">Cómo llegar</a>
		</div>
		<div>
			<h3>Horarios</h3>
			<p>Lunes a viernes de 16 a 19<br>Sábados de 11 a 16<br>Con cita previa</p>
		</div>
		<div>
			<h3>Hablemos</h3>
			<p><a href="<?php echo esc_url(fmw_wa('Quiero hacer una consulta.')); ?>" target="_blank" rel="noopener">WhatsApp 11 7107-0390</a><br><a href="<?php echo esc_url(FMW_IG); ?>" target="_blank" rel="noopener">Instagram @fogonerosmw</a></p>
		</div>
	</div>
	<div class="fmw-wrap fmw-pie__base">
		<span>© <?php echo esc_html(date('Y')); ?> Fogoneros MW</span>
		<span>Pagos seguros con Mercado Pago · Envíos a todo el país</span>
	</div>
</footer>
<?php
}

function fmw_fab($v) {
	if (in_array($v, ['checkout', 'carrito'], true)) return;
	$txt = 'Quiero hacer una consulta.';
	if ($v === 'producto') $txt = 'Quiero consultar por el ' . fmw_partes_nombre(get_the_title())[0] . '.';
	?>
<a class="fmw-fab" href="<?php echo esc_url(fmw_wa($txt)); ?>" target="_blank" rel="noopener" aria-label="Consultanos por WhatsApp" data-fab><span class="fmw-fab__ic"><?php echo fmw_icono('wa'); ?></span><span class="fmw-fab__tx">¿Dudas? Escribinos</span></a>
<?php
}

/* ---------- Tarjeta de producto ---------- */

function fmw_productos() {
	$ps = wc_get_products(['status' => 'publish', 'visibility' => 'catalog', 'limit' => -1]);
	$ps = array_values(array_filter($ps, function ($p) {
		$pg = fmw_pagos($p);
		return $pg && $pg['ops'];
	}));
	usort($ps, function ($a, $b) {
		$x = fmw_pagos($a); $y = fmw_pagos($b);
		$px = $x['contado'] !== null ? $x['contado'] : $x['ops'][0]['total'];
		$py = $y['contado'] !== null ? $y['contado'] : $y['ops'][0]['total'];
		return $px <=> $py;
	});
	return $ps;
}

function fmw_img_producto($p, $size = 'woocommerce_single') {
	$r = fmw_recorte($p->get_id());
	if ($r) return [$r, true];
	$u = wp_get_attachment_image_url($p->get_image_id(), $size);
	return [$u ? $u : wc_placeholder_img_src(), false];
}

function fmw_medida($nombre) {
	return preg_match('/(\d{2,3})\s*cm/', $nombre, $m) ? (int) $m[1] : 0;
}

function fmw_tarjeta($p, $i = 0) {
	list($titulo, $sub) = fmw_partes_nombre($p->get_name());
	list($img, $recorte) = fmw_img_producto($p);
	$regalo = stripos($p->get_short_description() . $p->get_description(), 'regalo') !== false;
	$cats = wp_list_pluck(get_the_terms($p->get_id(), 'product_cat') ?: [], 'slug');
	$personas = preg_match('/hasta\s+(\d+)\s+personas/i', wp_strip_all_tags($p->get_short_description() . ' ' . $p->get_description()), $m) ? (int) $m[1] : 0;
	?>
<a class="fmw-card fmw-rv" style="--d:<?php echo (int) ($i % 3) * 70; ?>ms" href="<?php echo esc_url($p->get_permalink()); ?>" data-cats="<?php echo esc_attr(implode(' ', $cats)); ?>" data-medida="<?php echo (int) fmw_medida($p->get_name()); ?>">
	<span class="fmw-card__foto<?php echo $recorte ? ' is-recorte' : ''; ?>">
		<img src="<?php echo esc_url($img); ?>" alt="<?php echo esc_attr($titulo); ?>" loading="<?php echo $i < 3 ? 'eager' : 'lazy'; ?>" width="800" height="800">
		<?php if ($regalo) : ?><span class="fmw-chip"><?php echo fmw_icono('regalo'); ?>Sartén de regalo</span><?php endif; ?>
	</span>
	<span class="fmw-card__txt">
		<span class="fmw-card__t"><?php echo esc_html($titulo); ?></span>
		<?php if ($sub) : ?><span class="fmw-card__s"><?php echo esc_html($sub); ?></span><?php endif; ?>
		<?php if ($personas) : ?><span class="fmw-card__p"><?php echo fmw_icono('personas'); ?>Hasta <?php echo $personas; ?> personas</span><?php endif; ?>
		<?php echo fmw_precio_bloque($p); ?>
	</span>
	<span class="fmw-card__ir"><?php echo fmw_icono('flecha'); ?></span>
</a>
<?php
}

/* ---------- Inicio ---------- */

function fmw_inicio() {
	$ps = fmw_productos();
	$desde = null;
	$max_n = 0;
	foreach ($ps as $p) {
		$pg = fmw_pagos($p);
		if ($pg['contado'] !== null) $desde = $desde === null ? $pg['contado'] : min($desde, $pg['contado']);
		if ($pg['max']) $max_n = max($max_n, $pg['max']['n']);
	}
	$b = fmw_img_base();
	?>
<section class="fmw-hero">
	<div class="fmw-hero__in fmw-wrap">
		<div class="fmw-hero__txt">
			<p class="fmw-kicker">Fabricantes · Benavídez, Buenos Aires</p>
			<h1 class="fmw-hero__h">Asar nunca fue tan fácil.</h1>
			<p class="fmw-hero__p">Fogoneros de hierro de 3,2&nbsp;mm, con parrilla, brasero y plancha. Los hacemos nosotros y te los llevamos a todo el país.</p>
			<div class="fmw-hero__cta">
				<a class="fmw-btn fmw-btn--brasa" href="<?php echo esc_url(fmw_url_catalogo()); ?>">Ver fogoneros<?php echo fmw_icono('flecha'); ?></a>
				<a class="fmw-btn fmw-btn--claro" href="<?php echo esc_url(fmw_wa('Quiero que me asesoren para elegir un fogonero.')); ?>" target="_blank" rel="noopener"><?php echo fmw_icono('wa'); ?>Te asesoramos</a>
			</div>
			<?php if ($desde !== null) : ?>
			<p class="fmw-hero__precio">Desde <b><?php echo fmw_m($desde); ?></b><?php if ($max_n) : ?> · hasta <?php echo (int) $max_n; ?> cuotas fijas con Mercado Pago<?php endif; ?></p>
			<?php endif; ?>
		</div>
		<div class="fmw-hero__foto">
			<img src="<?php echo esc_url($b . 'hero.webp'); ?>" alt="Fogonero Carretón con el fuego prendido y carne a la parrilla" fetchpriority="high" width="1200" height="1857">
			<span class="fmw-brasas" aria-hidden="true"><?php for ($i = 0; $i < 16; $i++) echo '<i style="--x:' . (8 + ($i * 37) % 84) . '%;--t:' . (3.2 + ($i % 5) * .7) . 's;--dl:' . (($i * 0.61) % 5) . 's;--s:' . (2 + $i % 3) . 'px"></i>'; ?></span>
		</div>
	</div>
	<ul class="fmw-sellos fmw-wrap">
		<li><?php echo fmw_icono('capas'); ?><span><b>Chapa de 3,2 mm</b>en todo el fogonero</span></li>
		<li><?php echo fmw_icono('llama'); ?><span><b>Pintura hasta 650°</b>no se descascara con el fuego</span></li>
		<li><?php echo fmw_icono('escudo'); ?><span><b>3 años de garantía</b>somos los fabricantes</span></li>
		<li><?php echo fmw_icono('camion'); ?><span><b>Envíos a todo el país</b>o retiro en Benavídez</span></li>
	</ul>
</section>

<section class="fmw-sec fmw-wrap" id="productos">
	<div class="fmw-sec__head">
		<h2 class="fmw-h2">Elegí tu fogonero</h2>
		<a class="fmw-link" href="<?php echo esc_url(fmw_url_catalogo()); ?>">Ver todo el catálogo<?php echo fmw_icono('flecha'); ?></a>
	</div>
	<div class="fmw-grid">
		<?php foreach (array_slice($ps, 0, 6) as $i => $p) fmw_tarjeta($p, $i); ?>
	</div>
</section>

<section class="fmw-pago" id="como-comprar">
	<div class="fmw-wrap">
		<h2 class="fmw-h2 fmw-h2--claro">Pagás como te quede mejor</h2>
		<p class="fmw-pago__lead">En cada producto elegís la forma de pago y ves el precio final antes de comprar. Sin letra chica.</p>
		<div class="fmw-pago__grid">
			<div class="fmw-pago__c fmw-rv">
				<?php echo fmw_icono('banco'); ?>
				<h3>Transferencia o efectivo</h3>
				<p>El mejor precio. Transferís cuando confirmamos tu pedido, o pagás en efectivo al retirar en el showroom.</p>
			</div>
			<div class="fmw-pago__c fmw-rv" style="--d:80ms">
				<?php echo fmw_icono('tarjeta'); ?>
				<h3>Cuotas fijas con Mercado Pago</h3>
				<p>3, 6 o 12 cuotas con tarjeta. Ves cuánto pagás por mes y el total desde el principio.</p>
			</div>
			<div class="fmw-pago__c fmw-rv" style="--d:160ms">
				<?php echo fmw_icono('camion'); ?>
				<h3>Lo recibís en tu casa</h3>
				<p>Envíos a todo el país por transporte. En Zona Norte, sin cargo superando el mínimo de compra.</p>
			</div>
		</div>
	</div>
</section>

<section class="fmw-hecho fmw-wrap">
	<div class="fmw-hecho__foto fmw-rv"><img src="<?php echo esc_url($b . 'asado.webp'); ?>" alt="Fogonero con asado a la cruz y parrilla llena" loading="lazy" width="1100" height="1955"></div>
	<div class="fmw-hecho__txt">
		<p class="fmw-kicker fmw-kicker--osc">Cómo están hechos</p>
		<h2 class="fmw-h2">Hierro pensado para durar toda la vida.</h2>
		<ul class="fmw-lista">
			<li><?php echo fmw_icono('check'); ?><span><b>Chapa de 3,2 mm</b> en todo el cuerpo del fogonero.</span></li>
			<li><?php echo fmw_icono('check'); ?><span><b>Doble altura de parrilla:</b> la ponés directo sobre el fuego y no se deforma ni se desuelda.</span></li>
			<li><?php echo fmw_icono('check'); ?><span><b>Pintura de alta temperatura,</b> resiste hasta 650 grados.</span></li>
			<li><?php echo fmw_icono('check'); ?><span><b>Más de 20 años en metalurgia.</b> Lo fabricamos y lo garantizamos 3 años.</span></li>
		</ul>
		<a class="fmw-btn fmw-btn--osc" href="<?php echo esc_url(fmw_url_catalogo()); ?>">Elegir el mío<?php echo fmw_icono('flecha'); ?></a>
	</div>
</section>

<?php fmw_bloque_showroom(); ?>

<section class="fmw-sec fmw-wrap fmw-faq">
	<h2 class="fmw-h2">Preguntas frecuentes</h2>
	<div class="fmw-faq__l">
		<?php foreach (fmw_faqs() as $q) : ?>
		<details class="fmw-faq__i"><summary><?php echo esc_html($q[0]); ?><span class="fmw-faq__mas" aria-hidden="true"></span></summary><div><p><?php echo wp_kses_post($q[1]); ?></p></div></details>
		<?php endforeach; ?>
	</div>
</section>
<?php
}

function fmw_faqs() {
	return [
		['¿Cuál medida me conviene?', 'Depende de para cuántos asás. Como referencia, el de 100 cm alcanza para unas 15 personas sólo con la parrilla. Si dudás, <a href="' . esc_url(fmw_wa('Quiero que me ayuden a elegir la medida.')) . '" target="_blank" rel="noopener">escribinos</a> y te recomendamos uno.'],
		['¿Las cuotas tienen interés?', 'Son cuotas fijas con Mercado Pago: el precio en cuotas ya incluye el recargo y lo ves completo antes de comprar, por mes y en total. Con transferencia o efectivo pagás el precio más bajo.'],
		['¿Hacen envíos?', 'Sí, a todo el país por transporte. Coordinamos la entrega según tu localidad y te pasamos el costo por WhatsApp. En varias localidades de Zona Norte el envío es sin cargo superando el mínimo de compra.'],
		['¿Puedo verlos antes de comprar?', 'Sí. Tenemos showroom en Altos del Encuentro Mall, Benavídez. Atendemos con cita previa: lunes a viernes de 16 a 19 y sábados de 11 a 16.'],
		['¿Tienen garantía?', 'Tres años. Somos los fabricantes, así que cualquier cosa la resolvemos nosotros.'],
	];
}

function fmw_bloque_showroom() {
	$b = fmw_img_base();
	?>
<section class="fmw-show">
	<div class="fmw-wrap fmw-show__in">
		<div class="fmw-show__txt">
			<p class="fmw-kicker">Showroom</p>
			<h2 class="fmw-h2 fmw-h2--claro">Vení a verlos de cerca.</h2>
			<ul class="fmw-datos">
				<li><?php echo fmw_icono('pin'); ?><span>Altos del Encuentro Mall<br>Av. Gral. Juan Domingo Perón 4175, Benavídez</span></li>
				<li><?php echo fmw_icono('reloj'); ?><span>Lunes a viernes de 16 a 19 · Sábados de 11 a 16<br>Atendemos con cita previa</span></li>
			</ul>
			<div class="fmw-hero__cta">
				<a class="fmw-btn fmw-btn--brasa" href="<?php echo esc_url(fmw_wa('Quiero coordinar una visita al showroom.')); ?>" target="_blank" rel="noopener"><?php echo fmw_icono('wa'); ?>Pedir una cita</a>
				<a class="fmw-btn fmw-btn--claro" href="<?php echo esc_url(FMW_MAPS); ?>" target="_blank" rel="noopener"><?php echo fmw_icono('pin'); ?>Cómo llegar</a>
			</div>
		</div>
		<div class="fmw-show__foto fmw-rv"><img src="<?php echo esc_url($b . 'showroom.webp'); ?>" alt="Showroom de Fogoneros MW con fogoneros en exhibición" loading="lazy" width="1200" height="1598"></div>
	</div>
</section>
<?php
}

/* ---------- Catálogo ---------- */

function fmw_catalogo() {
	$ps = fmw_productos();
	$cats = [];
	$medidas = [];
	foreach ($ps as $p) {
		foreach (get_the_terms($p->get_id(), 'product_cat') ?: [] as $t) {
			if ($t->slug !== 'sin-categorizar' && $t->slug !== 'uncategorized') $cats[$t->slug] = $t->name;
		}
		$m = fmw_medida($p->get_name());
		if ($m) $medidas[$m] = true;
	}
	ksort($medidas);
	$ver = isset($_GET['ver']) ? sanitize_title(wp_unslash($_GET['ver'])) : '';
	if (is_product_category()) $ver = get_queried_object()->slug;
	?>
<section class="fmw-cab">
	<div class="fmw-wrap">
		<h1 class="fmw-h1">Catálogo</h1>
		<p class="fmw-cab__p">Precio con transferencia o efectivo. En cada uno ves también las cuotas fijas con Mercado Pago.</p>
	</div>
</section>
<section class="fmw-wrap fmw-cat" data-catalogo>
	<div class="fmw-filtros" role="group" aria-label="Filtrar productos">
		<div class="fmw-filtros__g">
			<button type="button" class="fmw-pill" data-f-cat="" aria-pressed="<?php echo $ver ? 'false' : 'true'; ?>">Todos</button>
			<?php foreach ($cats as $s => $n) : ?><button type="button" class="fmw-pill" data-f-cat="<?php echo esc_attr($s); ?>" aria-pressed="<?php echo $ver === $s ? 'true' : 'false'; ?>"><?php echo esc_html($n); ?></button><?php endforeach; ?>
		</div>
		<?php if (count($medidas) > 1) : ?>
		<div class="fmw-filtros__g">
			<span class="fmw-filtros__l">Medida</span>
			<?php foreach (array_keys($medidas) as $m) : ?><button type="button" class="fmw-pill fmw-pill--m" data-f-med="<?php echo (int) $m; ?>" aria-pressed="false"><?php echo (int) $m; ?> cm</button><?php endforeach; ?>
		</div>
		<?php endif; ?>
	</div>
	<div class="fmw-grid" data-grid>
		<?php foreach ($ps as $i => $p) fmw_tarjeta($p, $i); ?>
	</div>
	<div class="fmw-vacio" data-vacio hidden>
		<p>No hay productos con ese filtro.</p>
		<button type="button" class="fmw-btn fmw-btn--osc" data-f-limpiar>Ver todos</button>
	</div>
	<?php if ($ver) : ?><script>window.FMW_VER=<?php echo wp_json_encode($ver); ?>;</script><?php endif; ?>
</section>
<?php
}

/* ---------- Producto ---------- */

function fmw_producto() {
	global $product;
	$p = $product;
	if (!$p) return;
	list($titulo, $sub) = fmw_partes_nombre($p->get_name());
	$pg = fmw_pagos($p);
	$fotos = [];
	list($img, $recorte) = fmw_img_producto($p);
	$fotos[] = ['u' => $img, 'r' => $recorte];
	$ids = array_merge([$p->get_image_id()], $p->get_gallery_image_ids());
	foreach (array_unique(array_filter($ids)) as $aid) {
		$u = wp_get_attachment_image_url($aid, 'large');
		if (!$u || fmw_es_flyer($u) || $u === $img) continue;
		if ($recorte && (int) $aid === (int) $p->get_image_id() && !preg_match('~\.(jpe?g)$~i', $u)) continue;
		$fotos[] = ['u' => $u, 'r' => false];
	}
	$corto = $p->get_short_description();
	$personas = preg_match('/hasta\s+(\d+)\s+personas/i', wp_strip_all_tags($corto . ' ' . $p->get_description()), $m) ? (int) $m[1] : 0;
	$incluye = [];
	if (preg_match_all('~<li[^>]*>(.*?)</li>~is', $corto, $mm)) $incluye = array_map('wp_strip_all_tags', $mm[1]);
	$regalo = '';
	if (preg_match('~<strong>([^<]*regalo[^<]*)</strong>~i', $corto . $p->get_description(), $rm)) $regalo = trim($rm[1], " .");
	$ops = $pg ? $pg['ops'] : [];
	$def = null;
	foreach ($ops as $o) { if ($o['tipo'] === 'transferencia') { $def = $o; break; } }
	if (!$def && $ops) $def = $ops[0];
	$cat = wc_get_product_category_list($p->get_id());
	?>
<div class="fmw-wrap fmw-prod">
	<nav class="fmw-migas" aria-label="Estás en"><a href="<?php echo esc_url(home_url('/')); ?>">Inicio</a><span>/</span><a href="<?php echo esc_url(fmw_url_catalogo()); ?>">Catálogo</a><span>/</span><span aria-current="page"><?php echo esc_html($titulo); ?></span></nav>
	<div class="fmw-prod__g">
		<div class="fmw-gal" data-gal>
			<div class="fmw-gal__v" data-gal-v>
				<?php foreach ($fotos as $i => $f) : ?>
				<figure class="fmw-gal__f<?php echo $f['r'] ? ' is-recorte' : ''; ?>"><img src="<?php echo esc_url($f['u']); ?>" alt="<?php echo esc_attr($titulo . ($i ? ' — foto ' . ($i + 1) : '')); ?>" <?php echo $i ? 'loading="lazy"' : 'fetchpriority="high"'; ?>></figure>
				<?php endforeach; ?>
			</div>
			<?php if (count($fotos) > 1) : ?>
			<div class="fmw-gal__th" role="tablist" aria-label="Fotos">
				<?php foreach ($fotos as $i => $f) : ?><button type="button" class="<?php echo $f['r'] ? 'is-recorte' : ''; ?>" role="tab" aria-selected="<?php echo $i ? 'false' : 'true'; ?>" aria-label="Foto <?php echo $i + 1; ?>" data-gal-i="<?php echo $i; ?>"><img src="<?php echo esc_url($f['u']); ?>" alt="" loading="lazy"></button><?php endforeach; ?>
			</div>
			<?php endif; ?>
		</div>

		<div class="fmw-buy">
			<h1 class="fmw-buy__t"><?php echo esc_html($titulo); ?></h1>
			<?php if ($sub) : ?><p class="fmw-buy__s"><?php echo esc_html($sub); ?></p><?php endif; ?>
			<?php if ($personas || $regalo) : ?>
			<div class="fmw-buy__tags">
				<?php if ($personas) : ?><span><?php echo fmw_icono('personas'); ?>Para hasta <?php echo $personas; ?> personas</span><?php endif; ?>
				<?php if ($regalo) : ?><span class="is-regalo"><?php echo fmw_icono('regalo'); ?><?php echo esc_html($regalo); ?></span><?php endif; ?>
			</div>
			<?php endif; ?>

			<?php if ($ops) : ?>
			<form class="fmw-form" method="post" action="<?php echo esc_url($p->get_permalink()); ?>" data-form>
				<div class="fmw-total" aria-live="polite">
					<span class="fmw-total__l" data-total-l><?php echo esc_html(fmw_total_label($def)); ?></span>
					<span class="fmw-total__m" data-total-m><?php echo esc_html(fmw_total_monto($def)); ?></span>
					<span class="fmw-total__n" data-total-n><?php echo esc_html(fmw_total_nota($def, $pg)); ?></span>
				</div>
				<fieldset class="fmw-ops">
					<legend>¿Cómo querés pagar?</legend>
					<?php foreach ($ops as $o) : ?>
					<label class="fmw-op">
						<input type="radio" name="variation_id" value="<?php echo (int) $o['vid']; ?>" data-slug="<?php echo esc_attr($o['slug']); ?>" data-l="<?php echo esc_attr(fmw_total_label($o)); ?>" data-m="<?php echo esc_attr(fmw_total_monto($o)); ?>" data-n="<?php echo esc_attr(fmw_total_nota($o, $pg)); ?>" data-b="<?php echo esc_attr(fmw_boton($o)); ?>" <?php checked($o === $def); ?>>
						<span class="fmw-op__b">
							<span class="fmw-op__ic"><?php echo fmw_icono($o['tipo'] === 'cuotas' ? 'tarjeta' : ($o['tipo'] === 'efectivo' ? 'billete' : 'banco')); ?></span>
							<span class="fmw-op__t"><?php echo esc_html(fmw_op_titulo($o)); ?><small><?php echo esc_html(fmw_op_detalle($o, $pg)); ?></small></span>
							<span class="fmw-op__m"><?php echo $o['tipo'] === 'cuotas' ? '<b>' . fmw_m($o['cuota']) . '</b><small>por mes</small>' : '<b>' . fmw_m($o['total']) . '</b>'; ?></span>
						</span>
					</label>
					<?php endforeach; ?>
				</fieldset>
				<input type="hidden" name="attribute_<?php echo esc_attr(FMW_ATTR); ?>" value="<?php echo esc_attr($def['slug']); ?>" data-attr>
				<input type="hidden" name="add-to-cart" value="<?php echo (int) $p->get_id(); ?>">
				<input type="hidden" name="product_id" value="<?php echo (int) $p->get_id(); ?>">
				<input type="hidden" name="quantity" value="1">
				<input type="hidden" name="fmw_directo" value="1">
				<button class="fmw-btn fmw-btn--brasa fmw-btn--xl" type="submit" data-comprar><span data-btxt><?php echo esc_html(fmw_boton($def)); ?></span><?php echo fmw_icono('flecha'); ?></button>
				<a class="fmw-btn fmw-btn--linea fmw-btn--xl" href="<?php echo esc_url(fmw_wa('Quiero consultar por el ' . $titulo . '.')); ?>" target="_blank" rel="noopener"><?php echo fmw_icono('wa'); ?>Consultar por WhatsApp</a>
			</form>
			<?php else : ?>
			<a class="fmw-btn fmw-btn--brasa fmw-btn--xl" href="<?php echo esc_url(fmw_wa('Quiero consultar el precio del ' . $titulo . '.')); ?>" target="_blank" rel="noopener"><?php echo fmw_icono('wa'); ?>Consultar precio</a>
			<?php endif; ?>

			<ul class="fmw-seguro">
				<li><?php echo fmw_icono('camion'); ?><span><b>Envío a todo el país</b> o retiro en el showroom de Benavídez</span></li>
				<li><?php echo fmw_icono('escudo'); ?><span><b>3 años de garantía</b> de fábrica</span></li>
				<li><?php echo fmw_icono('tarjeta'); ?><span><b>Pago seguro</b> con Mercado Pago o transferencia</span></li>
			</ul>
		</div>
	</div>

	<div class="fmw-det">
		<?php if ($incluye) : ?>
		<section class="fmw-det__c">
			<h2 class="fmw-h3">Qué incluye</h2>
			<ul class="fmw-lista fmw-lista--chica"><?php foreach ($incluye as $it) : ?><li><?php echo fmw_icono('check'); ?><span><?php echo esc_html($it); ?></span></li><?php endforeach; ?></ul>
		</section>
		<?php endif; ?>
		<section class="fmw-det__c">
			<h2 class="fmw-h3">Cómo están hechos</h2>
			<ul class="fmw-lista fmw-lista--chica">
				<li><?php echo fmw_icono('check'); ?><span>Chapa de 3,2 mm en todo el fogonero</span></li>
				<li><?php echo fmw_icono('check'); ?><span>Pintura de alta temperatura, hasta 650 grados</span></li>
				<li><?php echo fmw_icono('check'); ?><span>Doble altura de parrilla: va directo al fuego sin deformarse ni desoldarse</span></li>
				<li><?php echo fmw_icono('check'); ?><span>Fabricantes con más de 20 años en metalurgia</span></li>
			</ul>
		</section>
	</div>

	<?php
	$otros = array_values(array_filter(fmw_productos(), function ($x) use ($p) { return $x->get_id() !== $p->get_id(); }));
	if ($otros) :
	?>
	<section class="fmw-sec fmw-sec--top">
		<div class="fmw-sec__head"><h2 class="fmw-h2">También te puede gustar</h2><a class="fmw-link" href="<?php echo esc_url(fmw_url_catalogo()); ?>">Ver catálogo<?php echo fmw_icono('flecha'); ?></a></div>
		<div class="fmw-grid"><?php foreach (array_slice($otros, 0, 3) as $i => $x) fmw_tarjeta($x, $i); ?></div>
	</section>
	<?php endif; ?>
</div>
<?php if ($ops) : ?>
<div class="fmw-barra" data-barra aria-hidden="true">
	<span class="fmw-barra__m"><b data-total-m2><?php echo esc_html(fmw_total_monto($def)); ?></b><small data-total-l2><?php echo esc_html(fmw_total_label($def)); ?></small></span>
	<button type="button" class="fmw-btn fmw-btn--brasa" data-barra-btn tabindex="-1">Comprar</button>
</div>
<?php endif;
}

function fmw_op_titulo($o) {
	if ($o['tipo'] === 'transferencia') return 'Transferencia';
	if ($o['tipo'] === 'efectivo') return 'Efectivo en el showroom';
	return $o['n'] . ' cuotas ' . ($o['sin_interes'] ? 'sin interés' : 'fijas');
}

function fmw_op_detalle($o, $pg) {
	if ($o['tipo'] === 'transferencia') return 'Mejor precio. Te pasamos los datos al confirmar.';
	if ($o['tipo'] === 'efectivo') return 'Pagás al retirar en Benavídez, con cita previa.';
	return 'Total ' . fmw_m($o['total']) . ' con Mercado Pago';
}

function fmw_total_label($o) {
	if (!$o) return '';
	if ($o['tipo'] === 'cuotas') return $o['n'] . ' cuotas fijas de';
	return $o['tipo'] === 'efectivo' ? 'Pagás en efectivo' : 'Pagás por transferencia';
}

function fmw_total_monto($o) {
	if (!$o) return '';
	return $o['tipo'] === 'cuotas' ? fmw_m($o['cuota']) : fmw_m($o['total']);
}

function fmw_total_nota($o, $pg) {
	if (!$o) return '';
	if ($o['tipo'] === 'cuotas') return 'Total ' . fmw_m($o['total']) . ' · tarjeta de crédito con Mercado Pago';
	return 'Precio final';
}

function fmw_boton($o) {
	if (!$o) return 'Comprar';
	if ($o['tipo'] === 'cuotas') return 'Comprar en ' . $o['n'] . ' cuotas';
	return $o['tipo'] === 'efectivo' ? 'Reservar y pagar en el showroom' : 'Comprar con transferencia';
}

/* ---------- Contacto y nosotros ---------- */

function fmw_contacto() {
	?>
<section class="fmw-cab"><div class="fmw-wrap"><h1 class="fmw-h1">Showroom y contacto</h1><p class="fmw-cab__p">Te respondemos por WhatsApp en el día. Para venir al showroom, pedí una cita y te esperamos.</p></div></section>
<?php fmw_bloque_showroom(); ?>
<section class="fmw-sec fmw-wrap fmw-faq"><h2 class="fmw-h2">Antes de escribirnos</h2><div class="fmw-faq__l"><?php foreach (fmw_faqs() as $q) : ?><details class="fmw-faq__i"><summary><?php echo esc_html($q[0]); ?><span class="fmw-faq__mas" aria-hidden="true"></span></summary><div><p><?php echo wp_kses_post($q[1]); ?></p></div></details><?php endforeach; ?></div></section>
<?php
}

function fmw_nosotros() {
	$b = fmw_img_base();
	?>
<section class="fmw-cab"><div class="fmw-wrap"><h1 class="fmw-h1">Quiénes somos</h1><p class="fmw-cab__p">Una familia de metalúrgicos que hace fogoneros para reunir gente alrededor del fuego.</p></div></section>
<section class="fmw-hecho fmw-wrap">
	<div class="fmw-hecho__foto fmw-rv"><img src="<?php echo esc_url($b . 'noche.webp'); ?>" alt="Fogonero encendido de noche con carne y verduras a la parrilla" loading="lazy"></div>
	<div class="fmw-hecho__txt">
		<p class="fmw-kicker fmw-kicker--osc">Fogoneros MW</p>
		<h2 class="fmw-h2">Más de 20 años trabajando el hierro.</h2>
		<p class="fmw-prosa">Diseñamos y fabricamos cada fogonero en nuestro taller, con chapa de 3,2 mm y pintura de alta temperatura. Por eso podemos darte 3 años de garantía y resolver cualquier cosa nosotros mismos.</p>
		<p class="fmw-prosa">Los ves en nuestro showroom de Benavídez y los mandamos a todo el país.</p>
		<a class="fmw-btn fmw-btn--osc" href="<?php echo esc_url(fmw_url_catalogo()); ?>">Ver fogoneros<?php echo fmw_icono('flecha'); ?></a>
	</div>
</section>
<?php fmw_bloque_showroom();
}

function fmw_envoltura($titulo, $sc, $clase) {
	?>
<section class="fmw-wrap fmw-woo fmw-woo--<?php echo esc_attr($clase); ?>">
	<?php if ($titulo) : ?><h1 class="fmw-h1 fmw-woo__t"><?php echo esc_html($titulo); ?></h1><?php endif; ?>
	<?php echo do_shortcode($sc); ?>
</section>
<?php
}

/* ---------- Carrito, checkout y pedido ---------- */

add_filter('woocommerce_product_variation_title_include_attributes', function ($v) {
	return fmw_on() ? false : $v;
});

add_filter('wc_get_price_decimals', function ($d) {
	return fmw_on() ? 0 : $d;
}, 20);

add_filter('woocommerce_cart_item_thumbnail', function ($html, $item) {
	if (!fmw_on() || empty($item['product_id'])) return $html;
	$r = fmw_recorte($item['product_id']);
	return $r ? '<img src="' . esc_url($r) . '" alt="" width="152" height="152" loading="lazy">' : $html;
}, 20, 2);

add_filter('woocommerce_get_price_html', function ($html, $p) {
	if (!fmw_on() || is_admin() || !$p->is_type('variable')) return $html;
	return fmw_precio_bloque($p);
}, 20, 2);

add_filter('woocommerce_add_to_cart_redirect', function ($url) {
	if (!fmw_on() || empty($_REQUEST['fmw_directo'])) return $url;
	wc_clear_notices();
	return wc_get_checkout_url();
});

add_filter('woocommerce_get_item_data', function ($data, $item) {
	if (!fmw_on()) return $data;
	foreach ($data as $k => $d) {
		$val = isset($d['value']) ? $d['value'] : (isset($d['display']) ? $d['display'] : '');
		if (stripos($d['key'], 'pago') === false) continue;
		$o = fmw_tipo_pago(wp_strip_all_tags($val));
		if (!$o) continue;
		$data[$k]['key'] = 'Forma de pago';
		$data[$k]['value'] = $data[$k]['display'] = fmw_texto_pago($o, (float) $item['data']->get_price());
	}
	return $data;
}, 20, 2);

add_filter('woocommerce_order_item_display_meta_key', function ($k, $meta) {
	return ($meta->key === FMW_ATTR) ? 'Forma de pago' : $k;
}, 20, 2);

add_filter('woocommerce_order_item_display_meta_value', function ($v, $meta, $item) {
	if ($meta->key !== FMW_ATTR || !is_a($item, 'WC_Order_Item_Product')) return $v;
	$t = get_term_by('slug', $meta->value, FMW_ATTR);
	$o = fmw_tipo_pago($t ? $t->name : $meta->value);
	$q = max(1, (int) $item->get_quantity());
	return $o ? fmw_texto_pago($o, (float) $item->get_total() / $q) : $v;
}, 20, 3);

function fmw_tipos_carrito() {
	$t = [];
	if (!function_exists('WC') || !WC()->cart) return $t;
	foreach (WC()->cart->get_cart() as $it) {
		$p = $it['data'];
		if (!$p || !$p->is_type('variation')) continue;
		$a = $p->get_attributes();
		$slug = isset($a[FMW_ATTR]) ? $a[FMW_ATTR] : '';
		$term = $slug ? get_term_by('slug', $slug, FMW_ATTR) : null;
		$o = fmw_tipo_pago($term ? $term->name : $slug);
		if ($o) $t[$o['tipo']] = $o;
	}
	return $t;
}

function fmw_gateways_permitidos() {
	$tipos = fmw_tipos_carrito();
	if (!$tipos) return null;
	$mapa = ['cuotas' => ['woo-mercado-pago-basic'], 'transferencia' => ['bacs'], 'efectivo' => ['cod']];
	$ok = null;
	foreach (array_keys($tipos) as $t) {
		$g = isset($mapa[$t]) ? $mapa[$t] : [];
		$ok = $ok === null ? $g : array_values(array_intersect($ok, $g));
	}
	return $ok;
}

// Cada forma de pago es una variante con su propio precio: pagar con un medio distinto al elegido
// permitiría, por ejemplo, pagar con tarjeta el precio de transferencia. Se aplica siempre, no sólo con el diseño nuevo.
add_filter('woocommerce_available_payment_gateways', function ($gws) {
	if (is_admin() || is_wc_endpoint_url('order-pay')) return $gws;
	$ok = fmw_gateways_permitidos();
	if ($ok === null) return $gws;
	return array_intersect_key($gws, array_flip($ok));
}, 50);

add_action('woocommerce_after_checkout_validation', function ($data, $errors) {
	$ok = fmw_gateways_permitidos();
	if ($ok === null) return;
	if (!$ok) {
		$errors->add('fmw_mixto', 'Tu carrito tiene productos con formas de pago distintas. Compralos por separado o elegí la misma forma de pago para todos.');
		return;
	}
	$pm = isset($data['payment_method']) ? $data['payment_method'] : '';
	if (!in_array($pm, $ok, true)) $errors->add('fmw_medio', 'El medio de pago no corresponde a la forma de pago que elegiste en el producto.');
}, 20, 2);

add_filter('woocommerce_gateway_title', function ($t, $id) {
	if (!fmw_on()) return $t;
	if ($id === 'bacs') return 'Transferencia bancaria';
	if ($id === 'cod') return 'Efectivo en el showroom';
	return $t;
}, 20, 2);

add_filter('woocommerce_gateway_description', function ($d, $id) {
	if (!fmw_on() || is_admin()) return $d;
	if ($id === 'bacs') return 'Confirmás el pedido y te mandamos por WhatsApp los datos para transferir. Lo reservamos apenas se acredita.';
	if ($id === 'cod') return 'Pagás en efectivo cuando retirás en el showroom de Benavídez. Coordinamos el día por WhatsApp.';
	if ($id === 'woo-mercado-pago-basic') {
		$t = fmw_tipos_carrito();
		if (isset($t['cuotas'])) {
			$n = $t['cuotas']['n'];
			return 'Te llevamos a Mercado Pago para pagar con tarjeta. Elegí ' . $n . ' cuotas: el precio que ves acá ya es el de ' . $n . ' cuotas fijas.';
		}
		return 'Te llevamos a Mercado Pago para pagar con tarjeta, débito o dinero en cuenta.';
	}
	return $d;
}, 20, 2);

add_filter('woocommerce_checkout_fields', function ($f) {
	if (!fmw_on()) return $f;
	unset($f['billing']['billing_company'], $f['billing']['billing_address_2'], $f['shipping']['shipping_company'], $f['shipping']['shipping_address_2']);
	$cfg = [
		'billing_first_name' => ['Nombre', 10, 'form-row-first'],
		'billing_last_name' => ['Apellido', 20, 'form-row-last'],
		'billing_phone' => ['WhatsApp', 30, 'form-row-first'],
		'billing_email' => ['Email', 40, 'form-row-last'],
		'billing_country' => ['País', 50, 'form-row-wide'],
		'billing_address_1' => ['Calle y número', 60, 'form-row-wide'],
		'billing_city' => ['Localidad', 70, 'form-row-first'],
		'billing_state' => ['Provincia', 80, 'form-row-last'],
		'billing_postcode' => ['Código postal', 90, 'form-row-first'],
	];
	foreach ($cfg as $k => $c) {
		if (!isset($f['billing'][$k])) continue;
		$f['billing'][$k]['label'] = $c[0];
		$f['billing'][$k]['priority'] = $c[1];
		$f['billing'][$k]['class'] = [$c[2]];
		$f['billing'][$k]['placeholder'] = '';
	}
	$f['billing']['billing_phone']['placeholder'] = '11 2345-6789';
	$f['billing']['billing_phone']['description'] = 'Por acá coordinamos la entrega.';
	foreach (['billing_address_1', 'billing_city', 'billing_state', 'billing_postcode'] as $k) {
		if (isset($f['billing'][$k])) { $f['billing'][$k]['required'] = false; $f['billing'][$k]['class'][] = 'fmw-dir'; }
	}
	if (isset($f['order']['order_comments'])) {
		$f['order']['order_comments']['label'] = '¿Algo que quieras aclararnos?';
		$f['order']['order_comments']['placeholder'] = 'Opcional';
	}
	return $f;
}, 50);

add_filter('woocommerce_get_country_locale', function ($l) {
	if (!fmw_on()) return $l;
	$l['AR'] = array_merge(isset($l['AR']) ? $l['AR'] : [], [
		'address_1' => ['label' => 'Calle y número', 'required' => false, 'placeholder' => ''],
		'city' => ['label' => 'Localidad', 'required' => false],
		'state' => ['label' => 'Provincia', 'required' => false],
		'postcode' => ['label' => 'Código postal', 'required' => false],
	]);
	return $l;
}, 50);

add_filter('woocommerce_cart_needs_shipping_address', function ($v) {
	return fmw_on() ? false : $v;
});

add_filter('gettext', function ($t, $orig, $dom) {
	if ($dom !== 'woocommerce' || !function_exists('is_checkout') || !fmw_on()) return $t;
	$m = ['Billing details' => 'Tus datos', 'Billing &amp; Shipping' => 'Tus datos', 'Additional information' => 'Algo más', 'Shipping' => 'Entrega', 'Proceed to checkout' => 'Continuar con la compra', 'Cart totals' => 'Resumen'];
	return isset($m[$orig]) ? $m[$orig] : $t;
}, 20, 3);

add_filter('woocommerce_cart_item_name', function ($name, $item) {
	if (!fmw_on() || empty($item['data'])) return $name;
	$t = fmw_partes_nombre($item['data']->get_name())[0];
	return is_cart() ? '<a href="' . esc_url(get_permalink($item['product_id'])) . '">' . esc_html($t) . '</a>' : esc_html($t);
}, 20, 2);

add_action('woocommerce_review_order_before_payment', function () {
	if (!fmw_on()) return;
	$t = fmw_tipos_carrito();
	if (!isset($t['cuotas'])) return;
	$o = $t['cuotas'];
	echo '<div class="fmw-aviso">' . fmw_icono('tarjeta') . '<p>Elegiste <b>' . (int) $o['n'] . ' cuotas fijas</b>. En Mercado Pago seleccioná <b>' . (int) $o['n'] . ' cuotas</b> para pagarlo así.</p></div>';
});

function fmw_es_retiro() {
	$m = WC()->session ? (array) WC()->session->get('chosen_shipping_methods') : [];
	foreach ($m as $x) { if (strpos((string) $x, 'local_pickup') === 0) return true; }
	return false;
}

add_action('woocommerce_after_checkout_validation', function ($data, $errors) {
	if (!fmw_on() || fmw_es_retiro() || !WC()->cart || !WC()->cart->needs_shipping()) return;
	$faltan = [];
	if (empty($data['billing_address_1'])) $faltan[] = 'calle y número';
	if (empty($data['billing_city'])) $faltan[] = 'localidad';
	if (empty($data['billing_state'])) $faltan[] = 'provincia';
	if ($faltan) $errors->add('fmw_dir', 'Para mandártelo nos falta: ' . implode(', ', $faltan) . '. Si lo retirás, elegí “Retiro en el showroom”.');
}, 10, 2);

add_filter('woocommerce_order_button_text', function ($t) {
	if (!fmw_on()) return $t;
	$tipos = fmw_tipos_carrito();
	if (isset($tipos['cuotas'])) return 'Ir a pagar con Mercado Pago';
	return 'Confirmar pedido';
});

add_filter('woocommerce_thankyou_order_received_text', function ($t, $order) {
	if (!fmw_on() || !$order) return $t;
	return '';
}, 20, 2);

add_action('woocommerce_before_thankyou', function ($order_id) {
	if (!fmw_on()) return;
	$o = wc_get_order($order_id);
	if (!$o) return;
	$pm = $o->get_payment_method();
	$num = $o->get_order_number();
	$nombre = $o->get_billing_first_name();
	if ($pm === 'bacs') {
		$t = '¡Listo' . ($nombre ? ', ' . $nombre : '') . '! Recibimos tu pedido.';
		$p = 'Te escribimos por WhatsApp con los datos para transferir. Si querés, avisanos ahora y lo agilizamos.';
		$wa = fmw_wa('Hice el pedido #' . $num . ' y quiero pagarlo por transferencia.');
		$b = 'Pedir los datos por WhatsApp';
	} elseif ($pm === 'cod') {
		$t = '¡Listo' . ($nombre ? ', ' . $nombre : '') . '! Tu pedido está reservado.';
		$p = 'Coordinemos el día para que pases a retirarlo y pagarlo en el showroom de Benavídez.';
		$wa = fmw_wa('Hice el pedido #' . $num . ' y quiero coordinar el retiro en el showroom.');
		$b = 'Coordinar el retiro';
	} else {
		$pagado = $o->is_paid();
		$t = $pagado ? '¡Gracias' . ($nombre ? ', ' . $nombre : '') . '! Tu pago se acreditó.' : 'Recibimos tu pedido.';
		$p = $pagado ? 'Ya empezamos a prepararlo. Te escribimos por WhatsApp para coordinar la entrega.' : 'Apenas Mercado Pago confirme el pago te avisamos por WhatsApp.';
		$wa = fmw_wa('Hice el pedido #' . $num . '.');
		$b = 'Escribinos por WhatsApp';
	}
	echo '<div class="fmw-gracias"><span class="fmw-gracias__ic">' . fmw_icono('check') . '</span><p class="fmw-kicker fmw-kicker--osc">Pedido #' . esc_html($num) . '</p><h1 class="fmw-h1">' . esc_html($t) . '</h1><p>' . esc_html($p) . '</p><a class="fmw-btn fmw-btn--wa" href="' . esc_url($wa) . '" target="_blank" rel="noopener">' . fmw_icono('wa') . esc_html($b) . '</a></div>';
}, 5);

/* ---------- Estilos ---------- */

function fmw_css() {
	return <<<'CSS'
:root{--c0:#14110f;--c1:#1d1916;--c2:#2a2420;--cn:#f5f0e9;--pd:#ebe4da;--pd2:#e2d9cc;--tx:#1b1714;--gr:#6d645b;--gr2:#9a9087;--br:#d6521c;--br2:#ee6a2c;--ln:rgba(27,23,20,.12);--lnc:rgba(245,240,233,.14);--r:18px;--r2:28px;--ff:"Figtree",system-ui,sans-serif;--fd:"Big Shoulders Display","Arial Narrow",sans-serif;--sp:cubic-bezier(.22,1,.36,1)}
body.fmw{margin:0;background:var(--cn)!important;color:var(--tx)!important;font:16px/1.55 var(--ff)!important;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
.fmw *,.fmw *::before,.fmw *::after{box-sizing:border-box}
.fmw img{max-width:100%;height:auto;display:block}
.fmw a{color:inherit}
.fmw h1,.fmw h2,.fmw h3{margin:0;color:inherit;font-family:var(--ff);letter-spacing:0}
.fmw p{margin:0}
.fmw ul{margin:0;padding:0;list-style:none}
.fmw button{font:inherit}
.fmw .fmw-i{width:20px;height:20px;flex:none}
.fmw :focus-visible{outline:2px solid var(--br);outline-offset:3px;border-radius:6px}
.fmw-saltar{position:absolute;left:-999px;top:8px;background:#fff;padding:8px 12px;z-index:100}.fmw-saltar:focus{left:8px}
.joinchat,.wa-order-button,.wa-order-class,#wa-order-button,.wa-order-button-under-atc,.wa-order-button-shortdesc,.wa-order-button-after-atc,.wc-block-components-notice-banner+.wa-order-button{display:none!important}
.fmw-wrap{width:min(1240px,100% - 40px);margin-inline:auto}
.fmw .fmw-kicker{display:block;font:600 12px/1.2 var(--ff);letter-spacing:.16em;text-transform:uppercase;color:#e9a27c;margin:0 0 18px}
.fmw .fmw-kicker--osc{color:var(--br)}
.fmw-h1{font:800 clamp(40px,6vw,72px)/.92 var(--fd)!important;text-transform:uppercase;letter-spacing:.005em!important}
.fmw-h2{font:800 clamp(34px,4.4vw,56px)/.95 var(--fd)!important;text-transform:uppercase}
.fmw-h2--claro{color:var(--cn)}
.fmw-h3{font:800 26px/1 var(--fd)!important;text-transform:uppercase;margin-bottom:18px!important}
.fmw-link{display:inline-flex;align-items:center;gap:8px;font-weight:600;text-decoration:none;border-bottom:1.5px solid currentColor;padding-bottom:2px;transition:gap .3s var(--sp)}
.fmw-link:hover{gap:12px}
.fmw-link .fmw-i{width:16px;height:16px}
.fmw-btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:52px;padding:0 24px;border-radius:999px;border:1.5px solid transparent;font:600 16px/1 var(--ff);text-decoration:none!important;cursor:pointer;transition:transform .25s var(--sp),background-color .25s,border-color .25s,color .25s;white-space:nowrap}
.fmw-btn:active{transform:scale(.97)}
.fmw-btn .fmw-i{width:19px;height:19px;transition:transform .3s var(--sp)}
.fmw-btn:hover .fmw-i:last-child{transform:translateX(3px)}
.fmw-btn--brasa{background:var(--br);color:#fff!important}
.fmw-btn--brasa:hover{background:var(--br2)}
.fmw-btn--claro{border-color:rgba(245,240,233,.35);color:var(--cn)!important}
.fmw-btn--claro:hover{border-color:var(--cn);background:rgba(245,240,233,.06)}
.fmw-btn--osc{background:var(--c0);color:var(--cn)!important}
.fmw-btn--osc:hover{background:var(--c2)}
.fmw-btn--linea{border-color:var(--ln);color:var(--tx)!important;background:transparent}
.fmw-btn--linea:hover{border-color:var(--tx)}
.fmw-btn--wa{background:#1f8f4e;color:#fff!important}
.fmw-btn--wa:hover{background:#23a259}
.fmw-btn--xl{width:100%;min-height:58px;font-size:17px}

.fmw-top{position:sticky;top:0;z-index:50;background:rgba(20,17,15,.92);backdrop-filter:saturate(1.4) blur(14px);-webkit-backdrop-filter:saturate(1.4) blur(14px);color:var(--cn);border-bottom:1px solid var(--lnc)}
.admin-bar .fmw-top{top:32px}
.fmw-top__in{width:min(1240px,100% - 40px);margin-inline:auto;height:74px;display:flex;align-items:center;gap:28px}
.fmw-logo img{height:40px;width:auto}
.fmw-nav{display:flex;gap:4px;margin-left:12px}
.fmw-nav a{padding:10px 14px;border-radius:999px;text-decoration:none;font-weight:500;font-size:15px;color:rgba(245,240,233,.78);transition:color .2s,background-color .2s}
.fmw-nav a:hover,.fmw-nav a[aria-current]{color:var(--cn);background:rgba(245,240,233,.08)}
.fmw-top__acc{margin-left:auto;display:flex;align-items:center;gap:8px}
.fmw-top__wa{display:inline-flex;align-items:center;gap:8px;padding:10px 14px;border-radius:999px;text-decoration:none;font-weight:600;font-size:15px;color:var(--cn);border:1px solid var(--lnc);transition:border-color .2s}
.fmw-top__wa:hover{border-color:rgba(245,240,233,.4)}
.fmw-top__wa .fmw-i{color:#4fd283}
.fmw-cart{position:relative;display:grid;place-items:center;width:46px;height:46px;border-radius:999px;color:var(--cn);transition:background-color .2s}
.fmw-cart:hover{background:rgba(245,240,233,.08)}
.fmw-cart .fmw-i{width:23px;height:23px}
.fmw-cnum{position:absolute;top:4px;right:2px;min-width:19px;height:19px;padding:0 5px;border-radius:99px;background:var(--br);color:#fff;font:700 11px/19px var(--ff);text-align:center;transition:transform .35s var(--sp)}
.fmw-cnum.is-0{transform:scale(0)}
.fmw-burger{display:none;width:46px;height:46px;border:0;border-radius:999px;background:transparent;color:var(--cn);cursor:pointer}
.fmw-burger .fmw-i{width:24px;height:24px}
.fmw-sheet{border-top:1px solid var(--lnc);padding:12px 20px 22px;display:grid;gap:2px}
.fmw-sheet[hidden]{display:none}
.fmw-sheet a:not(.fmw-btn){display:flex;justify-content:space-between;align-items:center;padding:16px 4px;text-decoration:none;font:800 26px/1 var(--fd);text-transform:uppercase;color:var(--cn);border-bottom:1px solid var(--lnc)}
.fmw-sheet .fmw-btn{margin-top:16px}
@media (max-width:980px){.fmw-nav,.fmw-top__wa{display:none}.fmw-burger{display:grid;place-items:center}.fmw-top__in{height:64px}.fmw-logo img{height:34px}}
@media (min-width:981px){.fmw-sheet{display:none!important}}

.fmw-hero{background:var(--c0);color:var(--cn);position:relative;overflow:hidden}
.fmw-hero::before{content:"";position:absolute;inset:auto -10% -40% 30%;height:80%;background:radial-gradient(closest-side,rgba(214,82,28,.18),transparent);pointer-events:none}
.fmw-hero__in{display:grid;grid-template-columns:1.05fr .95fr;gap:56px;align-items:center;padding:56px 0 48px;position:relative}
.fmw-hero__h{font:900 clamp(56px,8.6vw,128px)/.86 var(--fd)!important;text-transform:uppercase;letter-spacing:-.005em!important;margin-bottom:26px!important;animation:fmwSube .9s var(--sp) both}
.fmw-hero__p{font-size:clamp(17px,1.5vw,20px);line-height:1.5;color:rgba(245,240,233,.75);max-width:30em;animation:fmwSube .9s .08s var(--sp) both}
.fmw-hero__cta{display:flex;flex-wrap:wrap;gap:12px;margin-top:32px;animation:fmwSube .9s .16s var(--sp) both}
.fmw-hero__precio{margin-top:28px;font-size:15px;color:rgba(245,240,233,.6);animation:fmwSube .9s .24s var(--sp) both}
.fmw-hero__precio b{color:var(--cn);font-weight:700}
.fmw-hero__foto{position:relative;border-radius:var(--r2);overflow:hidden;aspect-ratio:4/5;max-height:76vh;justify-self:end;width:100%;animation:fmwFoto 1.2s var(--sp) both;background:var(--c1)}
.fmw-hero__foto img{width:100%;height:100%;object-fit:cover;object-position:50% 62%;animation:fmwZoom 18s ease-out both}
.fmw-hero__foto::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 55%,rgba(20,17,15,.55));pointer-events:none}
.fmw-brasas{position:absolute;inset:0;pointer-events:none;z-index:1}
.fmw-brasas i{position:absolute;bottom:18%;left:var(--x);width:var(--s);height:var(--s);border-radius:50%;background:#ffb070;opacity:0;filter:blur(.4px);animation:fmwBrasa var(--t) var(--dl) linear infinite}
@keyframes fmwBrasa{0%{transform:translate3d(0,0,0);opacity:0}12%{opacity:.95}70%{opacity:.5}100%{transform:translate3d(18px,-46vh,0);opacity:0}}
@keyframes fmwSube{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}
@keyframes fmwFoto{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:none}}
@keyframes fmwZoom{from{transform:scale(1.1)}to{transform:scale(1)}}
.fmw-sellos{display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid var(--lnc);position:relative}
.fmw-sellos li{display:flex;gap:14px;align-items:flex-start;padding:26px 22px 30px 0}
.fmw-sellos li+li{padding-left:22px;border-left:1px solid var(--lnc)}
.fmw-sellos .fmw-i{width:26px;height:26px;color:#e9a27c;margin-top:2px}
.fmw-sellos span{font-size:14px;color:rgba(245,240,233,.6);line-height:1.4}
.fmw-sellos b{display:block;font-size:16px;color:var(--cn);font-weight:600;margin-bottom:2px}
@media (max-width:980px){.fmw-hero__in{grid-template-columns:1fr;gap:32px;padding:28px 0 36px}.fmw-hero__foto{order:-1;aspect-ratio:5/4;max-height:none}.fmw-sellos{grid-template-columns:1fr 1fr}.fmw-sellos li:nth-child(3){padding-left:0;border-left:0}.fmw-sellos li:nth-child(n+3){border-top:1px solid var(--lnc)}}
@media (max-width:560px){.fmw-sellos li{padding:18px 10px 18px 0;gap:10px}.fmw-sellos li+li{padding-left:12px}.fmw-sellos li:nth-child(3){padding-left:0}.fmw-sellos b{font-size:14.5px}.fmw-sellos span{font-size:13px}.fmw-hero__cta .fmw-btn{flex:1 1 100%}}

.fmw-sec{padding:96px 0 0}
.fmw-sec--top{padding-top:88px}
.fmw-sec__head{display:flex;justify-content:space-between;align-items:end;gap:20px;margin-bottom:36px}
.fmw-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}
@media (max-width:980px){.fmw-grid{grid-template-columns:1fr 1fr;gap:14px}.fmw-sec{padding-top:64px}}
@media (max-width:620px){.fmw-card__foto{aspect-ratio:4/3}.fmw-card__foto.is-recorte img{padding:3%}.fmw-grid{grid-template-columns:1fr}.fmw-sec__head{flex-direction:column;align-items:flex-start;gap:14px;margin-bottom:24px}}

.fmw-card{position:relative;display:flex;flex-direction:column;background:#fff;border-radius:var(--r2);overflow:hidden;text-decoration:none!important;color:var(--tx)!important;box-shadow:0 1px 0 var(--ln),0 0 0 1px var(--ln);transition:transform .5s var(--sp),box-shadow .5s var(--sp)}
.fmw-card:hover{transform:translateY(-4px);box-shadow:0 0 0 1px var(--ln),0 24px 48px -24px rgba(20,17,15,.35)}
.fmw-card__foto{position:relative;aspect-ratio:1/1;background:var(--pd);overflow:hidden}
.fmw-card__foto.is-recorte{background:radial-gradient(120% 80% at 50% 100%,var(--pd2),var(--pd) 60%)}
.fmw-card__foto.is-recorte::after{content:"";position:absolute;left:20%;right:20%;bottom:9%;height:7%;background:radial-gradient(closest-side,rgba(20,17,15,.28),transparent);z-index:0}
.fmw-card__foto img{position:relative;z-index:1;width:100%;height:100%;object-fit:cover;transition:transform .8s var(--sp)}
.fmw-card__foto.is-recorte img{object-fit:contain;padding:6%}
.fmw-card:hover .fmw-card__foto img{transform:scale(1.04)}
.fmw-chip{position:absolute;z-index:2;left:14px;top:14px;display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border-radius:99px;background:var(--c0);color:var(--cn);font:600 12.5px/1 var(--ff)}
.fmw-chip .fmw-i{width:15px;height:15px;color:#e9a27c}
.fmw-card__txt{display:flex;flex-direction:column;gap:6px;padding:20px 22px 24px;flex:1}
.fmw-card__t{font:800 27px/1 var(--fd);text-transform:uppercase}
.fmw-card__s{font-size:14px;color:var(--gr);line-height:1.4}
.fmw-card__p{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--gr);margin-top:2px}
.fmw-card__p .fmw-i{width:16px;height:16px}
.fmw-card .fmw-precio{margin-top:auto;padding-top:14px}
.fmw-card__ir{position:absolute;right:18px;bottom:22px;width:40px;height:40px;border-radius:99px;display:grid;place-items:center;background:var(--cn);transition:background-color .3s,color .3s,transform .4s var(--sp)}
.fmw-card:hover .fmw-card__ir{background:var(--br);color:#fff;transform:rotate(-45deg)}
.fmw-precio{display:flex;flex-direction:column;gap:2px}
.fmw-precio b{font:800 30px/1 var(--fd);letter-spacing:.01em}
.fmw-precio em{font-style:normal;font-size:12.5px;color:var(--gr);margin-top:2px}
.fmw-precio small{font-size:14px;color:var(--tx);font-weight:600;margin-top:6px}

.fmw-pago{background:var(--c0);color:var(--cn);margin-top:104px;padding:96px 0}
.fmw-pago__lead{color:rgba(245,240,233,.65);font-size:18px;max-width:34em;margin-top:16px!important}
.fmw-pago__grid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:48px}
.fmw-pago__c{padding:30px 28px;border-radius:var(--r2);background:var(--c1);border:1px solid var(--lnc)}
.fmw-pago__c .fmw-i{width:30px;height:30px;color:#e9a27c;margin-bottom:22px}
.fmw-pago__c h3{font:800 26px/1 var(--fd)!important;text-transform:uppercase;margin-bottom:10px!important}
.fmw-pago__c p{color:rgba(245,240,233,.65);font-size:15.5px}
@media (max-width:860px){.fmw-pago{margin-top:72px;padding:64px 0}.fmw-pago__grid{grid-template-columns:1fr}}

.fmw-hecho{display:grid;grid-template-columns:1fr 1fr;gap:72px;align-items:center;padding:104px 0}
.fmw-hecho__foto{border-radius:var(--r2);overflow:hidden;aspect-ratio:4/5}
.fmw-hecho__foto img{width:100%;height:100%;object-fit:cover}
.fmw-hecho__txt .fmw-h2{margin-bottom:28px}
.fmw-hecho__txt .fmw-btn{margin-top:32px}
.fmw-prosa{font-size:18px;color:var(--gr);margin-bottom:14px!important}
.fmw-lista{display:grid;gap:16px}
.fmw-lista li{display:flex;gap:12px;font-size:17px;line-height:1.45;color:var(--gr)}
.fmw-lista b{color:var(--tx);font-weight:600}
.fmw-lista .fmw-i{width:22px;height:22px;color:var(--br);margin-top:1px}
.fmw-lista--chica li{font-size:16px;color:var(--tx)}
@media (max-width:860px){.fmw-hecho{grid-template-columns:1fr;gap:32px;padding:72px 0}.fmw-hecho__foto{aspect-ratio:4/3}}

.fmw-show{background:var(--c1);color:var(--cn)}
.fmw-show__in{display:grid;grid-template-columns:1fr 1fr;gap:64px;align-items:center;padding:96px 0}
.fmw-show__foto{border-radius:var(--r2);overflow:hidden;aspect-ratio:5/4}
.fmw-show__foto img{width:100%;height:100%;object-fit:cover}
.fmw-datos{display:grid;gap:18px;margin-top:28px}
.fmw-datos li{display:flex;gap:14px;color:rgba(245,240,233,.75);font-size:16.5px}
.fmw-datos .fmw-i{width:24px;height:24px;color:#e9a27c}
@media (max-width:860px){.fmw-show__in{grid-template-columns:1fr;gap:32px;padding:64px 0}.fmw-show__foto{order:-1}}

.fmw-faq{padding-bottom:104px;display:grid;grid-template-columns:.8fr 1.2fr;gap:48px}
.fmw-faq__l{border-top:1px solid var(--ln)}
.fmw-faq__i{border-bottom:1px solid var(--ln)}
.fmw-faq__i summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:20px;padding:24px 0;font-size:19px;font-weight:600}
.fmw-faq__i summary::-webkit-details-marker{display:none}
.fmw-faq__mas{position:relative;width:16px;height:16px;flex:none}
.fmw-faq__mas::before,.fmw-faq__mas::after{content:"";position:absolute;left:0;top:7px;width:16px;height:2px;background:currentColor;border-radius:2px;transition:transform .35s var(--sp)}
.fmw-faq__mas::after{transform:rotate(90deg)}
.fmw-faq__i[open] .fmw-faq__mas::after{transform:rotate(0)}
.fmw-faq__i div{padding:0 40px 24px 0;color:var(--gr);font-size:16.5px}
.fmw-faq__i a{color:var(--br)}
@media (max-width:860px){.fmw-faq{grid-template-columns:1fr;gap:20px;padding-bottom:72px}.fmw-faq__i summary{font-size:17px;padding:20px 0}}

.fmw-pie{background:var(--c0);color:rgba(245,240,233,.65);padding:72px 0 28px;font-size:15px}
.fmw-pie__grid{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;gap:40px}
.fmw-pie__logo{height:46px;width:auto;margin-bottom:16px}
.fmw-pie h3{font:600 12px/1 var(--ff)!important;letter-spacing:.16em;text-transform:uppercase;color:var(--cn);margin-bottom:14px!important}
.fmw-pie a{text-decoration:none;color:var(--cn)}
.fmw-pie .fmw-link{margin-top:12px;font-size:14px}
.fmw-pie__base{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:56px;padding-top:24px;border-top:1px solid var(--lnc);font-size:13px}
@media (max-width:860px){.fmw-pie__grid{grid-template-columns:1fr 1fr;gap:32px}.fmw-pie__grid>div:first-child{grid-column:1/-1}}

.fmw-cab{background:var(--c0);color:var(--cn);padding:56px 0 52px}
.fmw-cab__p{margin-top:16px!important;color:rgba(245,240,233,.65);font-size:18px;max-width:36em}
.fmw-cat{padding:32px 0 104px}
.fmw-filtros{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px 24px;margin-bottom:28px;position:sticky;top:74px;z-index:10;padding:14px 0;background:linear-gradient(var(--cn) 80%,rgba(245,240,233,0))}
.admin-bar .fmw-filtros{top:106px}
.fmw-filtros__g{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.fmw-filtros__l{font-size:13px;color:var(--gr);margin-right:4px}
.fmw-pill{min-height:42px;padding:0 18px;border-radius:99px;border:1.5px solid var(--ln);background:transparent;color:var(--tx);font-weight:600;font-size:14.5px;cursor:pointer;transition:background-color .25s,border-color .25s,color .25s,transform .2s var(--sp)}
.fmw-pill:hover{border-color:var(--tx)}
.fmw-pill:active{transform:scale(.96)}
.fmw-pill[aria-pressed=true]{background:var(--c0);border-color:var(--c0);color:var(--cn)}
.fmw-card.is-fuera{display:none}
.fmw-vacio{text-align:center;padding:64px 0;color:var(--gr);display:grid;gap:20px;justify-items:center}
.fmw-vacio[hidden]{display:none}
@media (max-width:980px){.fmw-filtros{top:64px}.admin-bar .fmw-filtros{top:110px}}
@media (max-width:620px){.fmw-filtros{flex-wrap:nowrap;flex-direction:column;gap:8px}.fmw-filtros__g{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin-inline:-20px;padding-inline:20px}.fmw-filtros__g::-webkit-scrollbar{display:none}.fmw-pill{flex:none}.fmw-cab{padding:40px 0}}

.fmw-prod{padding:24px 0 104px}
.fmw-migas{display:flex;gap:8px;font-size:13.5px;color:var(--gr);margin-bottom:22px;flex-wrap:wrap}
.fmw-migas a{text-decoration:none}.fmw-migas a:hover{color:var(--tx)}
.fmw-prod__g{display:grid;grid-template-columns:1.12fr .88fr;gap:56px;align-items:start}
.fmw-gal{position:sticky;top:98px}
.admin-bar .fmw-gal{top:130px}
.fmw-gal__v{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;border-radius:var(--r2);background:var(--pd);aspect-ratio:1/1}
.fmw-gal__v::-webkit-scrollbar{display:none}
.fmw-gal__f{flex:0 0 100%;margin:0;scroll-snap-align:start;position:relative}
.fmw-gal__f img{width:100%;height:100%;object-fit:cover}
.fmw-gal__f.is-recorte{background:radial-gradient(120% 80% at 50% 100%,var(--pd2),var(--pd) 60%)}
.fmw-gal__f.is-recorte img{object-fit:contain;padding:7%}
.fmw-gal__th{display:flex;gap:10px;margin-top:12px;overflow-x:auto;scrollbar-width:none}
.fmw-gal__th button{flex:none;width:76px;height:76px;padding:0;border-radius:14px;overflow:hidden;border:2px solid transparent;background:var(--pd);cursor:pointer;opacity:.62;transition:opacity .25s,border-color .25s}
.fmw-gal__th button img{width:100%;height:100%;object-fit:cover}
.fmw-gal__th button.is-recorte img{object-fit:contain;padding:6px}
.fmw-gal__th button[aria-selected=true]{border-color:var(--tx);opacity:1}
.fmw-buy__t{font:900 clamp(44px,5vw,68px)/.9 var(--fd)!important;text-transform:uppercase}
.fmw-buy__s{margin-top:12px!important;font-size:17px;color:var(--gr)}
.fmw-buy__tags{display:flex;flex-wrap:wrap;gap:8px;margin-top:18px}
.fmw-buy__tags span{display:inline-flex;align-items:center;gap:7px;padding:8px 12px;border-radius:99px;background:var(--pd);font-size:14px;font-weight:500}
.fmw-buy__tags .fmw-i{width:17px;height:17px}
.fmw-buy__tags .is-regalo{background:var(--c0);color:var(--cn)}
.fmw-buy__tags .is-regalo .fmw-i{color:#e9a27c}
.fmw-form{margin-top:28px;display:grid;gap:12px}
.fmw-total{padding:22px 24px;border-radius:var(--r);background:var(--c0);color:var(--cn);display:grid;gap:4px}
.fmw-total__l{font-size:14px;color:rgba(245,240,233,.65)}
.fmw-total__m{font:900 54px/.95 var(--fd);letter-spacing:.01em}
.fmw-total__n{font-size:14px;color:rgba(245,240,233,.7)}
.fmw-total.is-cambio .fmw-total__m{animation:fmwPop .45s var(--sp)}
@keyframes fmwPop{0%{opacity:.2;transform:translateY(8px)}100%{opacity:1;transform:none}}
.fmw-ops{border:0;margin:8px 0 6px;padding:0;display:grid;gap:8px}
.fmw-ops legend{font-weight:700;font-size:15px;margin-bottom:10px;padding:0}
.fmw-op{display:block;cursor:pointer}
.fmw-op input{position:absolute;opacity:0;pointer-events:none}
.fmw-op__b{display:grid;grid-template-columns:auto 1fr auto;gap:14px;align-items:center;padding:15px 18px;border-radius:var(--r);background:#fff;box-shadow:0 0 0 1.5px var(--ln);transition:box-shadow .25s var(--sp),transform .2s var(--sp)}
.fmw-op:hover .fmw-op__b{box-shadow:0 0 0 1.5px rgba(27,23,20,.35)}
.fmw-op:active .fmw-op__b{transform:scale(.99)}
.fmw-op input:checked+.fmw-op__b{box-shadow:0 0 0 2.5px var(--tx)}
.fmw-op input:focus-visible+.fmw-op__b{box-shadow:0 0 0 2.5px var(--tx),0 0 0 6px rgba(214,82,28,.35)}
.fmw-op__ic{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:var(--cn);transition:background-color .25s,color .25s}
.fmw-op input:checked+.fmw-op__b .fmw-op__ic{background:var(--br);color:#fff}
.fmw-op__t{font-weight:700;font-size:15.5px;line-height:1.25;display:grid;gap:3px}
.fmw-op__t small{font-weight:400;font-size:13px;color:var(--gr)}
.fmw-op__m{text-align:right;display:grid}
.fmw-op__m b{font:800 23px/1 var(--fd);letter-spacing:.01em}
.fmw-op__m small{font-size:12px;color:var(--gr)}
.fmw-seguro{display:grid;gap:12px;margin-top:26px;padding-top:22px;border-top:1px solid var(--ln)}
.fmw-seguro li{display:flex;gap:12px;font-size:14.5px;color:var(--gr)}
.fmw-seguro b{color:var(--tx);font-weight:600}
.fmw-seguro .fmw-i{width:21px;height:21px;color:var(--tx)}
.fmw-det{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:72px}
.fmw-det__c{padding:32px;border-radius:var(--r2);background:#fff;box-shadow:0 0 0 1px var(--ln)}
.fmw-barra{position:fixed;left:0;right:0;bottom:0;z-index:40;display:none;align-items:center;justify-content:space-between;gap:16px;padding:12px 16px calc(12px + env(safe-area-inset-bottom));background:rgba(255,255,255,.94);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 -1px 0 var(--ln);transform:translateY(110%);transition:transform .45s var(--sp)}
.fmw-barra.is-on{transform:none}
.fmw-barra__m{display:grid;line-height:1.1}
.fmw-barra__m b{font:800 26px/1 var(--fd)}
.fmw-barra__m small{font-size:12.5px;color:var(--gr)}
.fmw-barra .fmw-btn{min-height:48px;padding:0 26px}
@media (max-width:980px){.fmw-prod__g{grid-template-columns:1fr;gap:28px}.fmw-gal{position:static}.fmw-gal__v{margin-inline:-20px;border-radius:0}.fmw-gal__th{display:none}.fmw-det{grid-template-columns:1fr;margin-top:48px}.fmw-barra{display:flex}.fmw-prod{padding-top:12px}}
@media (max-width:420px){.fmw-op__b{padding:13px 14px;gap:11px}.fmw-op__ic{width:36px;height:36px}.fmw-op__m b{font-size:21px}.fmw-total__m{font-size:46px}.fmw-det__c{padding:24px}}

.fmw-fab{position:fixed;right:20px;bottom:calc(20px + env(safe-area-inset-bottom));z-index:45;display:flex;align-items:center;gap:0;height:58px;padding:0 6px 0 6px;border-radius:99px;background:var(--c0);color:var(--cn)!important;text-decoration:none!important;box-shadow:0 14px 34px -12px rgba(20,17,15,.55),0 0 0 1px rgba(245,240,233,.08);transform:translateY(140%) scale(.9);opacity:0;transition:transform .6s var(--sp),opacity .4s,gap .45s var(--sp),padding .45s var(--sp)}
.fmw-fab.is-on{transform:none;opacity:1}
.fmw-fab.is-off{transform:translateY(140%) scale(.9);opacity:0}
.fmw-fab__ic{width:46px;height:46px;border-radius:99px;display:grid;place-items:center;background:#1f8f4e;transition:transform .3s var(--sp)}
.fmw-fab__ic .fmw-i{width:25px;height:25px;color:#fff}
.fmw-fab__tx{max-width:0;overflow:hidden;white-space:nowrap;font-weight:600;font-size:15px;transition:max-width .5s var(--sp),opacity .3s;opacity:0}
.fmw-fab.is-abierto,.fmw-fab:hover{gap:10px;padding-right:20px}
.fmw-fab.is-abierto .fmw-fab__tx,.fmw-fab:hover .fmw-fab__tx{max-width:190px;opacity:1}
.fmw-fab:active .fmw-fab__ic{transform:scale(.9)}
@media (max-width:980px){.fmw-v-producto .fmw-fab{display:none}}

.fmw-rv{opacity:0;transform:translateY(26px);transition:opacity .8s var(--sp) var(--d,0ms),transform .8s var(--sp) var(--d,0ms)}
.fmw-rv.is-in{opacity:1;transform:none}
.fmw-sin-js .fmw-rv{opacity:1;transform:none}

.fmw-woo{padding:48px 0 104px;min-height:50vh}
.fmw-woo__t{margin-bottom:32px!important}
.fmw-woo .woocommerce-notices-wrapper:empty{display:none}
.fmw-woo .woocommerce-message,.fmw-woo .woocommerce-info,.fmw-woo .woocommerce-error{list-style:none;margin:0 0 24px;padding:16px 20px;border-radius:var(--r);background:#fff;box-shadow:0 0 0 1px var(--ln);border:0;font-size:15px;color:var(--tx)}
.fmw-woo .woocommerce-error{box-shadow:0 0 0 1.5px #c0392b;color:#8e2a1f}
.fmw-woo .woocommerce-message::before,.fmw-woo .woocommerce-info::before,.fmw-woo .woocommerce-error::before{display:none}
.fmw-woo .woocommerce-info a,.fmw-woo .woocommerce-message a{color:var(--br);font-weight:600}
.fmw-woo table.shop_table{width:100%;border-collapse:separate;border-spacing:0;background:#fff;border-radius:var(--r2);box-shadow:0 0 0 1px var(--ln);overflow:hidden;border:0;margin:0}
.fmw-woo table.shop_table th,.fmw-woo table.shop_table td{padding:16px 20px;border:0;border-bottom:1px solid var(--ln);text-align:left;vertical-align:middle;font-size:15px;background:transparent}
.fmw-woo table.shop_table tr:last-child>*{border-bottom:0}
.fmw-woo table.shop_table thead th{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--gr);font-weight:600}
.fmw-woo .product-thumbnail img{width:76px;border-radius:12px;background:var(--pd)}
.fmw-woo .product-name a{font-weight:700;text-decoration:none}
.fmw-woo dl.variation{margin:6px 0 0;display:block;font-size:14px;color:var(--gr)}
.fmw-woo dl.variation dt,.fmw-woo dl.variation dd{display:inline;float:none}
.fmw-woo dl.variation dd p{display:inline}
.fmw-woo .woocommerce-shipping-fields{display:none}
.fmw-aviso{display:flex;gap:12px;align-items:flex-start;margin:20px 0 4px;padding:14px 16px;border-radius:14px;background:#fff4ec;box-shadow:0 0 0 1px rgba(214,82,28,.25);font-size:14.5px}
.fmw-aviso .fmw-i{color:var(--br);margin-top:1px}
.fmw-woo dl.variation dt,.fmw-woo dl.variation dd{margin:0;padding:0}
.fmw-woo dl.variation dd p{margin:0}
.fmw-woo a.remove{display:grid!important;place-items:center;width:32px;height:32px;border-radius:99px;color:var(--gr)!important;background:var(--cn);text-decoration:none;font-size:20px}
.fmw-woo a.remove:hover{background:#c0392b;color:#fff!important}
.fmw-woo .quantity input.qty{width:70px;height:44px;border-radius:12px;border:1.5px solid var(--ln);text-align:center;font:inherit;background:#fff}
.fmw-woo .actions .coupon,.fmw-woo .woocommerce-shipping-calculator{display:none!important}
.fmw-woo table.shop_table td.actions{text-align:right}
.fmw-woo .actions{padding:0!important;border:0!important}
.fmw-woo .cart-collaterals{display:flex;justify-content:flex-end;margin-top:28px}
.fmw-woo .cart_totals{width:min(440px,100%)}
.fmw-woo .cart_totals h2{font:800 28px/1 var(--fd)!important;text-transform:uppercase;margin-bottom:16px!important}
.fmw-woo .wc-proceed-to-checkout{padding:20px 0 0}
.fmw-woo .checkout-button,.fmw-woo #place_order,.fmw-woo .button.alt,.fmw-woo button.button,.fmw-woo a.button{display:inline-flex!important;align-items:center;justify-content:center;width:100%;min-height:58px;padding:0 24px!important;border-radius:999px!important;border:0!important;background:var(--br)!important;color:#fff!important;font:600 17px/1 var(--ff)!important;text-decoration:none!important;cursor:pointer;transition:background-color .25s,transform .2s var(--sp)}
.fmw-woo .checkout-button:hover,.fmw-woo #place_order:hover,.fmw-woo button.button:hover,.fmw-woo a.button:hover{background:var(--br2)!important}
.fmw-woo #place_order:active{transform:scale(.98)}
.fmw-woo .return-to-shop .button{width:auto}
.fmw-woo button.button[name=update_cart]{width:auto!important;min-height:44px;margin:12px 16px;background:transparent!important;color:var(--tx)!important;box-shadow:0 0 0 1.5px var(--ln);font-size:15px!important}
.fmw-woo button.button[name=update_cart]:disabled{display:none!important}
.fmw-woo button.button[name=update_cart]:hover{background:var(--cn)!important}
.fmw-woo .cart-empty{font-size:18px}
.fmw-woo form.checkout{display:grid;grid-template-columns:1.15fr .85fr;gap:40px;align-items:start}
.fmw-woo form.checkout>.woocommerce-NoticeGroup{grid-column:1/-1}
.fmw-woo #customer_details{display:grid;gap:24px}
.fmw-woo #customer_details .col-1,.fmw-woo #customer_details .col-2{width:100%;float:none;max-width:none;padding:0;flex:none}
.fmw-woo .woocommerce-billing-fields,.fmw-woo .woocommerce-additional-fields,.fmw-woo .woocommerce-shipping-fields{padding:28px;border-radius:var(--r2);background:#fff;box-shadow:0 0 0 1px var(--ln)}
.fmw-woo .woocommerce-billing-fields h3,.fmw-woo .woocommerce-additional-fields h3,.fmw-woo #order_review_heading{font:800 26px/1 var(--fd)!important;text-transform:uppercase;margin:0 0 20px!important}
.fmw-woo .woocommerce-billing-fields__field-wrapper{display:grid;grid-template-columns:1fr 1fr;gap:14px 16px}
.fmw-woo .form-row{margin:0!important;padding:0!important;width:auto!important;float:none!important}
.fmw-woo .form-row-wide{grid-column:1/-1}
.fmw-woo .form-row label{display:block;font-size:14px;font-weight:600;margin-bottom:6px;line-height:1.3}
.fmw-woo .form-row .required{color:var(--br);text-decoration:none}
.fmw-woo .form-row .optional{display:none}
.fmw-woo input.input-text,.fmw-woo textarea,.fmw-woo select,.fmw-woo .select2-container .select2-selection--single{width:100%;min-height:50px;padding:12px 14px;border-radius:12px!important;border:1.5px solid var(--ln)!important;background:var(--cn);font:16px/1.3 var(--ff);color:var(--tx);transition:border-color .2s,background-color .2s}
.fmw-woo .select2-container .select2-selection--single{display:flex;align-items:center}
.fmw-woo .select2-container .select2-selection--single .select2-selection__arrow{top:12px;right:8px}
.fmw-woo input.input-text:focus,.fmw-woo textarea:focus,.fmw-woo select:focus{outline:0;border-color:var(--tx)!important;background:#fff}
.fmw-woo textarea{min-height:96px}
.fmw-woo .form-row .description{font-size:13px;color:var(--gr);margin-top:6px;display:block!important;position:static!important;background:none!important;padding:0!important;color:var(--gr)!important}
.fmw-woo .form-row .description::before{display:none}
.fmw-woo .fmw-dir.is-oculto{display:none!important}
.fmw-woo #order_review_heading{display:none}
.fmw-woo #order_review{position:sticky;top:100px;padding:28px;border-radius:var(--r2);background:#fff;box-shadow:0 0 0 1px var(--ln)}
.fmw-woo #order_review::before{content:"Tu pedido";display:block;font:800 26px/1 var(--fd);text-transform:uppercase;margin-bottom:18px}
.fmw-woo #order_review table.shop_table{box-shadow:none;border-radius:0}
.fmw-woo #order_review table.shop_table th,.fmw-woo #order_review table.shop_table td{padding:12px 0}
.fmw-woo #order_review .order-total td,.fmw-woo #order_review .order-total th{font-size:18px}
.fmw-woo #order_review .order-total .amount{font:800 30px/1 var(--fd)}
.fmw-woo ul#shipping_method{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.fmw-woo ul#shipping_method li{display:flex;align-items:center;gap:8px;font-size:14.5px}
.fmw-woo #payment{background:transparent!important;border-radius:0}
.fmw-woo #payment ul.payment_methods{list-style:none;margin:16px 0 0;padding:0!important;border:0!important;display:grid;gap:10px}
.fmw-woo #payment ul.payment_methods li{padding:16px 18px!important;border-radius:var(--r);box-shadow:0 0 0 1.5px var(--ln);background:#fff;list-style:none}
.fmw-woo #payment ul.payment_methods li label{font-weight:700;font-size:15.5px;display:inline}
.fmw-woo #payment ul.payment_methods li img{display:inline-block;max-height:22px;width:auto;vertical-align:middle;margin-left:6px}
.fmw-woo #payment div.payment_box{background:var(--cn)!important;border-radius:12px;margin:12px 0 0!important;padding:12px 14px!important;font-size:14px;color:var(--gr)}
.fmw-woo #payment div.payment_box::before{display:none}
.fmw-woo #payment .place-order{padding:18px 0 0!important}
.fmw-woo .woocommerce-privacy-policy-text{font-size:12.5px;color:var(--gr);margin-bottom:14px}
.fmw-woo .woocommerce-form-coupon-toggle{display:none}
@media (max-width:980px){.fmw-woo form.checkout{grid-template-columns:1fr;gap:24px}.fmw-woo #order_review{position:static}.fmw-woo{padding:28px 0 72px}}
@media (max-width:620px){.fmw-woo .woocommerce-billing-fields__field-wrapper{grid-template-columns:1fr}.fmw-woo .woocommerce-billing-fields,.fmw-woo .woocommerce-additional-fields,.fmw-woo #order_review{padding:22px}.fmw-woo table.shop_table_responsive thead{display:none}.fmw-woo table.shop_table_responsive tr{display:grid;grid-template-columns:auto 1fr;padding:8px 0}.fmw-woo table.shop_table_responsive td{border:0!important;padding:6px 16px!important}.fmw-woo table.shop_table_responsive td::before{font-weight:600;color:var(--gr);font-size:13px;margin-right:8px}.fmw-woo .cart_totals{width:100%}}
.fmw-gracias{max-width:640px;margin:24px auto 48px;text-align:center;display:grid;gap:16px;justify-items:center}
.fmw-gracias__ic{width:72px;height:72px;border-radius:99px;display:grid;place-items:center;background:var(--br);color:#fff;animation:fmwFoto .7s var(--sp) both}
.fmw-gracias__ic .fmw-i{width:36px;height:36px;stroke-width:2.2}
.fmw .fmw-gracias .fmw-kicker{margin:8px 0 0}
.fmw-gracias p:not(.fmw-kicker){color:var(--gr);font-size:18px}
.fmw-gracias .fmw-btn{margin-top:8px}
.fmw-woo .woocommerce-order-overview{list-style:none;display:flex;flex-wrap:wrap;gap:10px;justify-content:center;padding:0;margin:0 0 32px}
.fmw-woo .woocommerce-order-overview li{padding:10px 14px;border-radius:12px;background:#fff;box-shadow:0 0 0 1px var(--ln);font-size:13px;color:var(--gr);border:0!important;margin:0!important}
.fmw-woo .woocommerce-order-overview li strong{display:block;color:var(--tx);font-size:15px}
.fmw-woo .woocommerce-order-details__title,.fmw-woo .woocommerce-column__title{font:800 26px/1 var(--fd)!important;text-transform:uppercase;margin:32px 0 16px!important}
.fmw-woo .woocommerce-customer-details address{padding:20px;border-radius:var(--r);background:#fff;box-shadow:0 0 0 1px var(--ln);border:0;font-style:normal}
.fmw-woo .woocommerce-bacs-bank-details,.fmw-woo .woocommerce-thankyou-order-received{display:none}
@media (prefers-reduced-motion:reduce){.fmw *,.fmw *::before,.fmw *::after{animation:none!important;transition:none!important}.fmw-rv{opacity:1;transform:none}.fmw-brasas{display:none}}
CSS;
}

/* ---------- Comportamiento ---------- */

function fmw_js() {
	return <<<'JS'
(function(){
var d=document,$=function(s,c){return (c||d).querySelector(s)},$$=function(s,c){return [].slice.call((c||d).querySelectorAll(s))};
var red=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var b=$('[data-burger]'),sh=$('[data-sheet]');
if(b&&sh){b.addEventListener('click',function(){var o=sh.hidden;sh.hidden=!o;b.setAttribute('aria-expanded',o);b.setAttribute('aria-label',o?'Cerrar menú':'Abrir menú');});}
if('IntersectionObserver' in window&&!red){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('is-in');io.unobserve(e.target);}})},{rootMargin:'0px 0px -8% 0px'});$$('.fmw-rv').forEach(function(el){io.observe(el)});}else{$$('.fmw-rv').forEach(function(el){el.classList.add('is-in')});}
var cat=$('[data-catalogo]');
if(cat){var fc=window.FMW_VER||'',fm=0,cards=$$('.fmw-card',cat),vac=$('[data-vacio]',cat);
function apl(){var n=0;cards.forEach(function(c){var ok=(!fc||(' '+c.dataset.cats+' ').indexOf(' '+fc+' ')>-1)&&(!fm||+c.dataset.medida===fm);c.classList.toggle('is-fuera',!ok);if(ok){n++;c.classList.add('is-in')}});vac.hidden=n>0;
$$('[data-f-cat]',cat).forEach(function(x){x.setAttribute('aria-pressed',x.dataset.fCat===fc)});$$('[data-f-med]',cat).forEach(function(x){x.setAttribute('aria-pressed',+x.dataset.fMed===fm)});
var u=new URL(location.href);if(fc)u.searchParams.set('ver',fc);else u.searchParams.delete('ver');history.replaceState(null,'',u);}
$$('[data-f-cat]',cat).forEach(function(x){x.addEventListener('click',function(){fc=x.dataset.fCat;apl()})});
$$('[data-f-med]',cat).forEach(function(x){x.addEventListener('click',function(){var m=+x.dataset.fMed;fm=fm===m?0:m;apl()})});
var l=$('[data-f-limpiar]',cat);if(l)l.addEventListener('click',function(){fc='';fm=0;apl()});
if(fc)apl();}
var g=$('[data-gal]');
if(g){var v=$('[data-gal-v]',g),th=$$('[data-gal-i]',g);
th.forEach(function(t){t.addEventListener('click',function(){var i=+t.dataset.galI;v.scrollTo({left:v.clientWidth*i,behavior:red?'auto':'smooth'})})});
v.addEventListener('scroll',function(){var i=Math.round(v.scrollLeft/v.clientWidth);th.forEach(function(t,k){t.setAttribute('aria-selected',k===i)})},{passive:true});}
var f=$('[data-form]');
if(f){var tot=$('.fmw-total',f),at=$('[data-attr]',f),bt=$('[data-btxt]',f),m2=$('[data-total-m2]'),l2=$('[data-total-l2]');
$$('input[name=variation_id]',f).forEach(function(r){r.addEventListener('change',function(){if(!r.checked)return;at.value=r.dataset.slug;$('[data-total-l]',f).textContent=r.dataset.l;$('[data-total-m]',f).textContent=r.dataset.m;$('[data-total-n]',f).textContent=r.dataset.n;bt.textContent=r.dataset.b;if(m2){m2.textContent=r.dataset.m;l2.textContent=r.dataset.l}tot.classList.remove('is-cambio');void tot.offsetWidth;tot.classList.add('is-cambio');})});
f.addEventListener('submit',function(){var s=$('[data-comprar]',f);s.disabled=true;s.style.opacity=.7;$('[data-btxt]',s).textContent='Un momento…';});
var br=$('[data-barra]'),bb=$('[data-barra-btn]'),cb=$('[data-comprar]',f);
if(br&&'IntersectionObserver' in window){new IntersectionObserver(function(es){var e=es[0];var fuera=!e.isIntersecting&&e.boundingClientRect.top<0;br.classList.toggle('is-on',fuera);br.setAttribute('aria-hidden',!fuera);bb.tabIndex=fuera?0:-1;},{rootMargin:'-80px 0px 0px 0px'}).observe(cb);bb.addEventListener('click',function(){$('.fmw-ops',f).scrollIntoView({behavior:red?'auto':'smooth',block:'center'})});}}
var fab=$('[data-fab]');
if(fab){setTimeout(function(){fab.classList.add('is-on');if(!sessionStorage.getItem('fmwFab')){fab.classList.add('is-abierto');sessionStorage.setItem('fmwFab',1);setTimeout(function(){fab.classList.remove('is-abierto')},4200)}},1200);
var pie=$('[data-pie]');if(pie&&'IntersectionObserver' in window)new IntersectionObserver(function(es){fab.classList.toggle('is-off',es[0].isIntersecting)}).observe(pie);}
if(window.jQuery){var jq=window.jQuery;function dir(){var r=jq('input[name^="shipping_method"]:checked').val()||jq('input[name^="shipping_method"]').val()||'';jq('.fmw-dir').toggleClass('is-oculto',r.indexOf('local_pickup')===0)}jq(d.body).on('updated_checkout',dir);jq(d.body).on('change','input[name^="shipping_method"]',dir);dir();}
})();
JS;
}
