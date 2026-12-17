"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  cambiarBotDelChat,
  cambiarEtiquetas,
  desmarcarVenta,
  eliminarMensaje,
  enviarArchivo,
  enviarAudio,
  reportarFallaMicrofono,
  enviarMensaje,
  marcarAtendido,
  marcarLeido,
  recuperarMensaje,
  marcarVenta,
  responderVentaSugerida,
  mensajesDelChat,
  prepararSubidas,
  urlsDeMensajes,
  agendarRetomar,
} from "@/app/(panel)/chats/acciones";
import {
  etiquetaDia,
  mismoDia,
  nombreDeChat,
  telefonoLindo,
} from "@/components/formato";
import { useAviso } from "@/components/ui/avisos";
import { Boton } from "@/components/ui/boton";
import {
  IconoAbajo,
  IconoAtencion,
  IconoCopiar,
  IconoEnviar,
  IconoTilde,
  IconoVolver,
} from "@/components/ui/iconos";
import { useCanal } from "@/components/ui/tiempo-real";
import { SOLO_ESCUCHAR } from "@/lib/bot/modo";
import { MAX_AUDIO_BYTES } from "@/lib/audio-formato";
import type {
  ChatVista,
  MensajeVista,
  NotaVista,
  UrlsFirmadas,
} from "@/lib/queries";
import { ETIQUETAS, etiquetaPrincipal, type Etiqueta } from "@/lib/tipos";
import { Burbuja, type MensajeLocal } from "./burbuja";
import { ProveedorEnsenar } from "./ensenar";
import { aPendientes, Bandeja, BotonAdjuntar, subirArchivo, type Pendiente } from "./adjuntos";
import { AyudaMicrofono, BarraGrabando, BotonGrabarConTelefono, BotonMicrofono, diagnosticarMicrofono, mensajeDeMicrofono, puedeGrabar, useGrabadora, useMantenerParaGrabar, type AudioGrabado } from "./grabadora";
import { COLOR_ETIQUETA } from "./etiqueta";
import { useChats } from "./marco";
import { BandaVenta, BotonVenta, DialogoVenta, SugerenciaVenta, TarjetaPerdido, ventaSugerida } from "./venta";
import { BandaRetomar, BotonRetomar, DialogoRetomar, diaLegible } from "./retomar";

const sinSuscripcion = () => () => {};
// WhatsApp deja eliminar para todos hasta unos dos días después de mandar.
const VENTANA_BORRADO_MS = 2 * 24 * 60 * 60 * 1000;

function borrable(m: MensajeLocal) {
  return (
    !m.local &&
    m.autor !== "cliente" &&
    m.estado === "ok" &&
    !m.borrado_at &&
    Date.now() - new Date(m.creado).getTime() < VENTANA_BORRADO_MS
  );
}

function unir(base: MensajeLocal[], nuevos: MensajeVista[]) {
  const mapa = new Map(base.map((m) => [m.id, m]));
  for (const n of nuevos) {
    // El mensaje que mandó esta pantalla vuelve de la base con su id real: reemplaza al temporal.
    if (n.autor === "humano") {
      const temporal = [...mapa.values()].find(
        (m) => m.local && m.autor === "humano" && m.tipo === n.tipo && m.texto === n.texto,
      );
      if (temporal) mapa.delete(temporal.id);
    }
    mapa.set(n.id, { ...mapa.get(n.id), ...n });
  }
  return [...mapa.values()].sort((a, b) => a.creado.localeCompare(b.creado));
}

type Props = {
  chat: ChatVista;
  mensajes: MensajeVista[];
  urls: UrlsFirmadas;
  notas: NotaVista[];
  hayAnteriores: boolean;
};

export function Conversacion({
  chat: chatInicial,
  mensajes,
  urls: urlsIniciales,
  notas,
  hayAnteriores,
}: Props) {
  const avisar = useAviso();
  const { parchar } = useChats();
  const [chat, setChat] = useState(chatInicial);
  const [lista, setLista] = useState<MensajeLocal[]>(mensajes);
  const [urls, setUrls] = useState(urlsIniciales);
  const [hayMas, setHayMas] = useState(hayAnteriores);
  const [texto, setTexto] = useState("");
  const [ventaAbierta, setVentaAbierta] = useState(false);
  const [retomarAbierto, setRetomarAbierto] = useState(false);
  const [elegido, setElegido] = useState<string | null>(null);
  const borrando = useRef(new Map<string, Promise<unknown>>());
  const [cargandoViejos, iniciarViejos] = useTransition();
  const [, iniciar] = useTransition();
  const renovados = useRef(new Set<string>());
  const audios = useRef(new Map<string, AudioGrabado>());
  const micro = useSyncExternalStore(sinSuscripcion, puedeGrabar, () => false);
  const [sinPermiso, setSinPermiso] = useState<"sitio" | "telefono" | null>(null);
  const [insisteMicro, setInsisteMicro] = useState(false);
  const [pendientes, setPendientes] = useState<Pendiente[]>([]);
  const [arrastrando, setArrastrando] = useState(false);
  const archivos = useRef(new Map<string, { pendiente: Pendiente; caption: string | null }>());
  const id = chatInicial.id;

  useEffect(() => {
    if (chatInicial.no_leidos === 0) return;
    parchar(id, { no_leidos: 0 });
    marcarLeido(id);
  }, [chatInicial.no_leidos, id, parchar]);

  async function firmar(ids: string[]) {
    const r = await urlsDeMensajes(ids);
    if (r.ok) setUrls((u) => ({ ...u, ...r.urls }));
  }

  useCanal(
    `fg-chat-${id}`,
    (canal) =>
      canal
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "fg_mensajes",
            filter: `chat_id=eq.${id}`,
          },
          (cambio) => {
            if (cambio.eventType === "DELETE") return;
            const fila = cambio.new as MensajeVista;
            setLista((l) => unir(l, [fila]));
            if (fila.media_path) firmar([fila.id]);
            if (
              cambio.eventType === "INSERT" &&
              fila.autor === "cliente" &&
              document.visibilityState === "visible"
            ) {
              parchar(id, { no_leidos: 0 });
              marcarLeido(id);
            }
          },
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "fg_chats",
            filter: `id=eq.${id}`,
          },
          (cambio) => setChat((c) => ({ ...c, ...(cambio.new as ChatVista) })),
        ),
    async () => {
      const r = await mensajesDelChat(id, null);
      if (!r.ok) return;
      setLista((l) => unir(l, r.mensajes));
      setUrls((u) => ({ ...u, ...r.urls }));
    },
  );

  function cambiar(
    campos: Partial<ChatVista>,
    accion: () => Promise<{ ok: boolean; error?: string }>,
  ) {
    const previo = chat;
    setChat({ ...chat, ...campos });
    parchar(id, campos);
    iniciar(async () => {
      const r = await accion();
      if (r.ok) return;
      setChat(previo);
      parchar(id, previo);
      avisar("error", r.error ?? "No pudimos guardar el cambio.");
    });
  }

  function etiquetar(etiquetas: Etiqueta[]) {
    const previas = chat.etiquetas ?? [];
    if (
      etiquetas.length === previas.length &&
      etiquetas.every((e) => previas.includes(e))
    )
      return;
    const poner = (lista: Etiqueta[]) => () => cambiarEtiquetas(id, lista);
    cambiar(
      { etiquetas, etiqueta: etiquetaPrincipal(etiquetas) },
      poner(etiquetas),
    );
    avisar("ok", etiquetas.length ? "Etiquetas guardadas." : "Sin etiquetas.", {
      texto: "Deshacer",
      alHacer: () =>
        cambiar(
          { etiquetas: previas, etiqueta: etiquetaPrincipal(previas) },
          poner(previas),
        ),
    });
  }

  function guardarVenta(monto: number | null, dia: string) {
    setVentaAbierta(false);
    const previo = {
      venta_at: chat.venta_at,
      venta_monto: chat.venta_monto,
      venta_por: chat.venta_por,
      venta_el: chat.venta_el,
      etiqueta: chat.etiqueta,
      etiquetas: chat.etiquetas ?? [],
    };
    if (previo.venta_at) {
      if (monto === previo.venta_monto && dia === previo.venta_el) return;
      cambiar({ venta_monto: monto, venta_el: dia }, () => marcarVenta(id, monto, dia));
      avisar("ok", "Venta corregida.");
      return;
    }
    cambiar(
      {
        venta_at: new Date().toISOString(),
        venta_monto: monto,
        venta_el: dia,
        etiqueta: "vendido",
        etiquetas: ["vendido"],
      },
      () => marcarVenta(id, monto, dia),
    );
    avisar("ok", "Venta anotada. En unos segundos le avisamos a Santi.", {
      texto: "Deshacer",
      alHacer: () =>
        cambiar(previo, async () => {
          const r = await desmarcarVenta(id);
          return r.ok && previo.etiquetas.length
            ? cambiarEtiquetas(id, previo.etiquetas)
            : r;
        }),
    });
  }

  function todaviaNo() {
    const previo = chat.venta_sugerida_no_at;
    cambiar({ venta_sugerida_no_at: new Date().toISOString() }, () => responderVentaSugerida(id, true));
    avisar("ok", "Listo, no la anotamos.", {
      texto: "Deshacer",
      alHacer: () => cambiar({ venta_sugerida_no_at: previo }, () => responderVentaSugerida(id, false)),
    });
  }

  function sacarVenta() {
    setVentaAbierta(false);
    const previo = {
      venta_at: chat.venta_at,
      venta_monto: chat.venta_monto,
      venta_por: chat.venta_por,
      venta_el: chat.venta_el,
      etiqueta: chat.etiqueta,
      etiquetas: chat.etiquetas ?? [],
    };
    cambiar(
      {
        venta_at: null,
        venta_monto: null,
        venta_por: null,
        venta_el: null,
        etiqueta: null,
        etiquetas: [],
      },
      () => desmarcarVenta(id),
    );
    avisar("ok", "Sacamos la venta de esta charla.", {
      texto: "Deshacer",
      alHacer: () => cambiar(previo, () => marcarVenta(id, previo.venta_monto, previo.venta_el)),
    });
  }

  function marcarBorrado(mensajeId: string, borrado_at: string | null) {
    setLista((l) => l.map((x) => (x.id === mensajeId ? { ...x, borrado_at } : x)));
  }

  function eliminar(m: MensajeLocal) {
    setElegido(null);
    marcarBorrado(m.id, new Date().toISOString());
    const pedido = eliminarMensaje(m.id).then((r) => {
      if (r.ok) return true;
      marcarBorrado(m.id, null);
      avisar("error", r.error);
      return false;
    });
    borrando.current.set(m.id, pedido);
    avisar("ok", "Mensaje eliminado.", {
      texto: "Deshacer",
      alHacer: async () => {
        marcarBorrado(m.id, null);
        if (!(await pedido)) return;
        const r = await recuperarMensaje(m.id);
        if (r.ok) return;
        marcarBorrado(m.id, new Date().toISOString());
        avisar("error", r.error);
      },
    });
  }

  function agendar(dia: string | null, nota: string | null) {
    setRetomarAbierto(false);
    const previo = { retomar_el: chat.retomar_el, retomar_nota: chat.retomar_nota };
    if (dia === previo.retomar_el && nota === previo.retomar_nota) return;
    cambiar({ retomar_el: dia, retomar_nota: dia ? nota : null }, () => agendarRetomar(id, dia, nota));
    avisar("ok", dia ? `El bot le escribe el ${diaLegible(dia)}.` : "Ya no se retoma.", {
      texto: "Deshacer",
      alHacer: () =>
        cambiar(previo, () => agendarRetomar(id, previo.retomar_el, previo.retomar_nota)),
    });
  }

  function mandar(contenido: string) {
    const temporal: MensajeLocal = {
      id: `temp-${crypto.randomUUID()}`,
      chat_id: id,
      autor: "humano",
      tipo: "texto",
      texto: contenido,
      transcripcion: null,
      media_path: null,
      media_mime: null,
      media_nombre: null,
      estado: "enviando",
      borrado_at: null,
      creado: new Date().toISOString(),
      local: true,
    };
    setLista((l) => [...l, temporal]);
    setChat((c) => ({
      ...c,
      bot_activo: false,
      atencion: false,
      atencion_motivo: null,
    }));
    parchar(id, {
      bot_activo: false,
      atencion: false,
      atencion_motivo: null,
      ultimo_preview: contenido,
      ultimo_autor: "humano",
      ultimo_at: temporal.creado,
    });
    iniciar(async () => {
      const r = await enviarMensaje(id, contenido);
      setLista((l) =>
        l.map((m) =>
          m.id === temporal.id
            ? { ...m, estado: r.ok ? "ok" : "error", fallo: !r.ok }
            : m,
        ),
      );
      if (!r.ok) avisar("error", r.error);
    });
  }

  function mandarAudio(audio: AudioGrabado, reemplaza?: string) {
    if (audio.blob.size > MAX_AUDIO_BYTES) {
      avisar("error", "Ese audio pesa demasiado. Mandá uno de menos de 4 minutos.");
      return;
    }
    const temporal: MensajeLocal = {
      id: `temp-${crypto.randomUUID()}`,
      chat_id: id,
      autor: "humano",
      tipo: "audio",
      texto: null,
      transcripcion: null,
      media_path: `local/${crypto.randomUUID()}`,
      media_mime: audio.mime,
      media_nombre: null,
      estado: "enviando",
      borrado_at: null,
      creado: new Date().toISOString(),
      local: true,
    };
    audios.current.set(temporal.id, audio);
    setUrls((u) => ({ ...u, [temporal.media_path as string]: audio.url }));
    setLista((l) => [...l.filter((m) => m.id !== reemplaza), temporal]);
    setChat((c) => ({ ...c, bot_activo: false, atencion: false, atencion_motivo: null }));
    parchar(id, {
      bot_activo: false,
      atencion: false,
      atencion_motivo: null,
      ultimo_preview: "Audio",
      ultimo_autor: "humano",
      ultimo_at: temporal.creado,
    });
    iniciar(async () => {
      const datos = new FormData();
      datos.set("chatId", id);
      datos.set("audio", audio.blob, "audio");
      let r: Awaited<ReturnType<typeof enviarAudio>>;
      try {
        r = await enviarAudio(datos);
      } catch {
        r = { ok: false, error: "No se pudo enviar el audio. Revisá tu conexión." };
      }
      // El audio queda guardado por si hay que reintentar: la fila real reemplaza a la temporal.
      if (!r.ok && r.id) audios.current.set(r.id, audio);
      setLista((l) =>
        l.map((m) =>
          m.id === temporal.id
            ? { ...m, estado: r.ok ? "ok" : "error", fallo: !r.ok }
            : m,
        ),
      );
      if (!r.ok) avisar("error", r.error);
    });
  }

  const grabadora = useGrabadora(
    mandarAudio,
    (error) => {
      void diagnosticarMicrofono(error).then((falta) => {
        void reportarFallaMicrofono({
          error: error instanceof DOMException ? error.name : String(error).slice(0, 80),
          falta,
          navegador: navigator.userAgent.slice(0, 160),
        }).catch(() => undefined);
        if (falta === "sitio" || falta === "telefono") setSinPermiso(falta);
        else avisar("error", mensajeDeMicrofono(falta));
      });
    },
    () => avisar("error", "Muy corto. Mantené apretado el micrófono mientras hablás, o tocalo una vez."),
  );
  const mantener = useMantenerParaGrabar(grabadora);

  async function agregar(elegidos: File[]) {
    const { nuevos, aviso } = await aPendientes(elegidos, pendientes.length);
    if (aviso) avisar("error", aviso);
    if (nuevos.length) setPendientes((p) => [...p, ...nuevos]);
  }

  function sacarPendiente(pid: string) {
    setPendientes((p) => {
      const fuera = p.find((x) => x.id === pid);
      if (fuera) URL.revokeObjectURL(fuera.url);
      return p.filter((x) => x.id !== pid);
    });
  }

  function progresar(mid: string, cambios: Partial<MensajeLocal>) {
    setLista((l) => l.map((m) => (m.id === mid ? { ...m, ...cambios } : m)));
  }

  function mandarArchivos(lote: { pendiente: Pendiente; caption: string | null }[], reemplaza?: string) {
    const ahora = new Date().getTime();
    const temporales = lote.map(({ pendiente: p, caption }, i): MensajeLocal => ({
      id: `temp-${crypto.randomUUID()}`,
      chat_id: id,
      autor: "humano",
      tipo: p.tipo,
      texto: caption,
      transcripcion: null,
      media_path: `local/${p.id}`,
      media_mime: p.archivo.type || null,
      media_nombre: p.archivo.name,
      estado: "enviando",
      borrado_at: null,
      creado: new Date(ahora + i).toISOString(),
      local: true,
      progreso: 0,
    }));
    setUrls((u) => ({ ...u, ...Object.fromEntries(lote.map(({ pendiente: p }) => [`local/${p.id}`, p.url])) }));
    setLista((l) => [...l.filter((m) => m.id !== reemplaza), ...temporales]);
    setChat((c) => ({ ...c, bot_activo: false, atencion: false, atencion_motivo: null }));
    const ultimo = lote[lote.length - 1].pendiente.tipo;
    parchar(id, {
      bot_activo: false,
      atencion: false,
      atencion_motivo: null,
      ultimo_preview: ultimo === "imagen" ? "Foto" : ultimo === "video" ? "Video" : "Archivo",
      ultimo_autor: "humano",
      ultimo_at: temporales[temporales.length - 1].creado,
    });

    void (async () => {
      const fallar = (mid: string, error: string, item: (typeof lote)[number]) => {
        archivos.current.set(mid, item);
        progresar(mid, { estado: "error", fallo: true, progreso: undefined });
        avisar("error", error);
      };
      let preparadas: Awaited<ReturnType<typeof prepararSubidas>>;
      try {
        preparadas = await prepararSubidas(id, lote.map(({ pendiente: p }) => ({ nombre: p.archivo.name, tamano: p.archivo.size })));
      } catch {
        preparadas = { ok: false, error: "No se pudo enviar. Revisá tu conexión." };
      }
      if (!preparadas.ok) {
        const error = preparadas.error;
        lote.forEach((item, i) => fallar(temporales[i].id, error, item));
        return;
      }
      // De a uno y en orden: así le llegan al cliente en el mismo orden en que se eligieron.
      for (const [i, item] of lote.entries()) {
        const mid = temporales[i].id;
        const subida = preparadas.subidas[i];
        try {
          await subirArchivo(subida.url, item.pendiente.archivo, (f) => progresar(mid, { progreso: f }));
        } catch {
          fallar(mid, "No se pudo subir el archivo. Revisá tu conexión.", item);
          continue;
        }
        progresar(mid, { progreso: 1 });
        let r: Awaited<ReturnType<typeof enviarArchivo>>;
        try {
          r = await enviarArchivo({
            chatId: id,
            path: subida.path,
            mime: item.pendiente.archivo.type,
            nombre: item.pendiente.archivo.name,
            tamano: item.pendiente.archivo.size,
            caption: item.caption,
          });
        } catch {
          r = { ok: false, error: "No se pudo enviar. Revisá tu conexión." };
        }
        if (!r.ok) {
          if (r.id) archivos.current.set(r.id, item);
          fallar(mid, r.error, item);
          continue;
        }
        progresar(mid, { estado: "ok", progreso: undefined });
      }
    })();
  }

  function alSoltar(e: DragEvent<HTMLDivElement>) {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    setArrastrando(false);
    const elegidos = Array.from(e.dataTransfer.files);
    if (elegidos.length) void agregar(elegidos);
  }

  function alPegar(e: ClipboardEvent<HTMLTextAreaElement>) {
    const pegados = Array.from(e.clipboardData.files);
    if (!pegados.length) return;
    e.preventDefault();
    void agregar(pegados);
  }

  const pidiendoMicro = grabadora.estado === "pidiendo";
  useEffect(() => {
    if (!pidiendoMicro) return;
    // Cartel de Chrome en bucle (Android le negó el micrófono): getUserMedia ni resuelve ni falla.
    const t = window.setTimeout(() => setSinPermiso("telefono"), 8000);
    return () => window.clearTimeout(t);
  }, [pidiendoMicro]);

  function reintentar(m: MensajeLocal) {
    if (m.tipo === "audio") {
      const guardado = audios.current.get(m.id);
      if (!guardado) {
        avisar("error", "Grabá el audio de nuevo.");
        return;
      }
      audios.current.delete(m.id);
      mandarAudio(guardado, m.id);
      return;
    }
    if (m.tipo === "imagen" || m.tipo === "video" || m.tipo === "documento") {
      const guardado = archivos.current.get(m.id);
      if (!guardado) {
        avisar("error", "Elegí el archivo de nuevo.");
        return;
      }
      archivos.current.delete(m.id);
      mandarArchivos([guardado], m.id);
      return;
    }
    setLista((l) =>
      m.local
        ? l.filter((x) => x.id !== m.id)
        : l.map((x) => (x.id === m.id ? { ...x, reintentado: true } : x)),
    );
    if (m.texto) mandar(m.texto);
  }

  function alEnviar(e?: FormEvent) {
    e?.preventDefault();
    const contenido = texto.trim();
    if (pendientes.length) {
      // El comentario va de pie en el primero, como en WhatsApp.
      mandarArchivos(pendientes.map((p, i) => ({ pendiente: p, caption: i === 0 && contenido ? contenido : null })));
      setPendientes([]);
      setTexto("");
      return;
    }
    if (!contenido) return;
    setTexto("");
    mandar(contenido);
  }

  function alTeclear(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      e.key === "Enter" &&
      !e.shiftKey &&
      window.matchMedia("(pointer: fine)").matches
    ) {
      e.preventDefault();
      alEnviar();
    }
  }

  function cargarAnteriores() {
    const desde = lista.find((m) => !m.local)?.creado;
    if (!desde) return;
    iniciarViejos(async () => {
      const r = await mensajesDelChat(id, desde);
      if (!r.ok) {
        avisar("error", r.error);
        return;
      }
      setLista((l) => unir(l, r.mensajes));
      setUrls((u) => ({ ...u, ...r.urls }));
      setHayMas(r.mensajes.length > 0 && r.mensajes.length % 60 === 0);
    });
  }

  function renovar(m: MensajeVista) {
    if (renovados.current.has(m.id)) return false;
    renovados.current.add(m.id);
    firmar([m.id]);
    return true;
  }

  return (
    <ProveedorEnsenar notasIniciales={notas}>
      <div
        className="relative flex h-full flex-col"
        onDragEnter={(e) => e.dataTransfer.types.includes("Files") && setArrastrando(true)}
        onDragOver={(e) => e.dataTransfer.types.includes("Files") && e.preventDefault()}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setArrastrando(false)}
        onDrop={alSoltar}
      >
        {arrastrando && (
          <div className="soltar-aca pointer-events-none absolute inset-3 z-30 grid place-items-center rounded-3xl border-2 border-dashed border-brasa-texto bg-fondo/85 backdrop-blur-sm">
            <p className="text-xl font-semibold text-tinta">Soltá para adjuntar</p>
          </div>
        )}
        <Encabezado
          chat={chat}
          onBot={(activo) =>
            cambiar({ bot_activo: activo }, () => cambiarBotDelChat(id, activo))
          }
          onAtendido={() =>
            cambiar({ atencion: false, atencion_motivo: null }, () =>
              marcarAtendido(id),
            )
          }
          onEtiqueta={etiquetar}
          onVenta={() => setVentaAbierta(true)}
          onRetomar={() => setRetomarAbierto(true)}
          onTodaviaNo={todaviaNo}
        />
        <DialogoRetomar
          abierto={retomarAbierto}
          diaInicial={chat.retomar_el}
          notaInicial={chat.retomar_nota}
          onCerrar={() => setRetomarAbierto(false)}
          onGuardar={agendar}
          onQuitar={() => agendar(null, null)}
        />
        <DialogoVenta
          abierto={ventaAbierta}
          vendida={Boolean(chat.venta_at)}
          montoInicial={chat.venta_monto ? Number(chat.venta_monto) : null}
          diaInicial={chat.venta_el}
          onCerrar={() => setVentaAbierta(false)}
          onGuardar={guardarVenta}
          onSacar={sacarVenta}
        />

        <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto px-3 py-4 md:px-5">
          <div className="mx-auto w-full max-w-3xl">
            {hayMas && (
              <div className="mb-4 text-center">
                <Boton
                  variante="secundario"
                  onClick={cargarAnteriores}
                  disabled={cargandoViejos}
                >
                  {cargandoViejos ? "Trayendo…" : "Ver mensajes anteriores"}
                </Boton>
              </div>
            )}
            {lista.length === 0 ? (
              <p className="py-10 text-center text-tinta-2">
                Todavía no hay mensajes en este chat.
              </p>
            ) : (
              <ol className="flex flex-col gap-2.5">
                {lista.map((m, i) => {
                  const previo = lista[i - 1];
                  const nuevoDia =
                    !previo || !mismoDia(previo.creado, m.creado);
                  return (
                    <li key={m.id}>
                      {nuevoDia && (
                        <p
                          suppressHydrationWarning
                          className="py-2 text-center text-base font-semibold text-tinta-2"
                        >
                          {etiquetaDia(m.creado)}
                        </p>
                      )}
                      <Burbuja
                        mensaje={m}
                        url={m.media_path ? urls[m.media_path] : undefined}
                        onRenovar={() => renovar(m)}
                        onReintentar={() => reintentar(m)}
                        elegido={elegido === m.id}
                        onElegir={() => setElegido((e) => (e === m.id ? null : m.id))}
                        onEliminar={borrable(m) ? () => eliminar(m) : undefined}
                      />
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>

        <form
          onSubmit={alEnviar}
          className="border-t border-linea bg-placa/70 px-3 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]"
        >
          <div className="mx-auto max-w-3xl">
            {chat.bot_activo && !SOLO_ESCUCHAR && (
              <p className="mb-1.5 text-base text-tinta-2">
                Si escribís vos, el bot deja de contestar acá.
              </p>
            )}
            {grabadora.estado === "grabando" ? (
              <BarraGrabando
                segundos={grabadora.segundos}
                onda={grabadora.onda}
                onCancelar={grabadora.cancelar}
                onEnviar={grabadora.enviar}
                manteniendo={mantener.manteniendo}
                arrastre={mantener.arrastre}
              />
            ) : (
              <>
              {sinPermiso && !pendientes.length && (
                <AyudaMicrofono
                  falta={sinPermiso}
                  insiste={insisteMicro}
                  onCerrar={() => {
                    setSinPermiso(null);
                    setInsisteMicro(false);
                  }}
                  onReintentar={() => {
                    // Si Chrome sigue bloqueando, el aviso se queda y lo dice: antes se redibujaba igual y parecía que el botón no hacía nada.
                    setInsisteMicro(true);
                    void grabadora.empezar();
                  }}
                  alElegir={(a) => {
                    setSinPermiso(null);
                    mandarAudio(a);
                  }}
                />
              )}
              {pendientes.length > 0 && (
                <Bandeja pendientes={pendientes} onSacar={sacarPendiente} onSumar={(a) => void agregar(a)} />
              )}
              <div className="flex items-end gap-2">
                <BotonAdjuntar alElegir={(a) => void agregar(a)} />
                <label className="min-w-0 flex-1">
                  <span className="sr-only">Escribirle al cliente</span>
                  <textarea
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    onKeyDown={alTeclear}
                    onPaste={alPegar}
                    rows={1}
                    maxLength={4000}
                    placeholder={pendientes.length ? "Agregá un comentario" : "Escribí un mensaje"}
                    className="max-h-40 min-h-12 w-full resize-none rounded-xl border border-control bg-fondo/60 px-3.5 py-2.5 placeholder:text-tinta-3 focus:border-brasa-texto"
                  />
                </label>
                {!texto.trim() && !pendientes.length && micro && sinPermiso ? (
                  <BotonGrabarConTelefono alElegir={(a) => mandarAudio(a)} />
                ) : !texto.trim() && !pendientes.length && micro ? (
                  <BotonMicrofono
                    onClick={grabadora.empezar}
                    onPointerDown={mantener.alApretar}
                    pidiendo={grabadora.estado === "pidiendo"}
                  />
                ) : (
                  <button
                    type="submit"
                    aria-label="Enviar mensaje"
                    disabled={!texto.trim() && !pendientes.length}
                    className="grid size-12 shrink-0 place-items-center rounded-xl bg-brasa text-sobre-brasa transition-[background-color,transform,opacity] duration-150 ease-salida hover:bg-brasa-viva active:scale-95 disabled:opacity-55"
                  >
                    <IconoEnviar />
                  </button>
                )}
              </div>
              </>
            )}
          </div>
        </form>
      </div>
    </ProveedorEnsenar>
  );
}

function Encabezado({
  chat,
  onBot,
  onAtendido,
  onEtiqueta,
  onVenta,
  onRetomar,
  onTodaviaNo,
}: {
  chat: ChatVista;
  onBot: (activo: boolean) => void;
  onAtendido: () => void;
  onEtiqueta: (etiquetas: Etiqueta[]) => void;
  onVenta: () => void;
  onRetomar: () => void;
  onTodaviaNo: () => void;
}) {
  const avisar = useAviso();
  const [copiado, setCopiado] = useState(false);
  const [motivoEntero, setMotivoEntero] = useState(false);
  const telefono = telefonoLindo(chat.telefono);
  const nombre = nombreDeChat(chat);
  const datos = [
    telefono && telefono !== nombre ? telefono : null,
    chat.desde_web && !chat.origen ? "Llegó desde la web" : null,
  ].filter(Boolean);

  async function copiar() {
    if (!chat.telefono) return;
    try {
      await navigator.clipboard.writeText(
        `+${chat.telefono.replace(/\D/g, "")}`,
      );
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1800);
    } catch {
      avisar("error", "No pudimos copiar el teléfono.");
    }
  }

  return (
    <header className="border-b border-linea bg-placa/70 pt-[env(safe-area-inset-top)]">
      <div className="flex items-center gap-1 px-2 pt-1.5 pb-1 lg:gap-2 lg:px-4 lg:pt-3">
        <Link
          href="/chats"
          aria-label="Volver a los chats"
          className="grid size-11 shrink-0 place-items-center rounded-lg text-tinta-2 hover:bg-alta lg:hidden"
        >
          <IconoVolver />
        </Link>
        <div className="min-w-0 flex-1 pl-1">
          <h1 className="truncate text-2xl leading-tight font-bold [overflow-wrap:normal] lg:text-3xl">
            {nombre}
          </h1>
          {datos.length > 0 && (
            <p className="truncate text-[0.9375rem] text-tinta-2 [overflow-wrap:normal] lg:text-base">
              {datos.join(" · ")}
            </p>
          )}
        </div>
        {telefono && (
          <button
            type="button"
            onClick={copiar}
            aria-label={copiado ? "Teléfono copiado" : "Copiar teléfono"}
            className="grid size-11 shrink-0 place-items-center rounded-lg text-tinta-2 hover:bg-alta"
          >
            {copiado ? <IconoTilde className="text-exito" /> : <IconoCopiar />}
          </button>
        )}
        {!SOLO_ESCUCHAR && (
          <InterruptorBot activo={chat.bot_activo} onCambio={onBot} />
        )}
      </div>

      {chat.interes && !chat.venta_at && (
        <p className="flex items-start gap-2 px-4 pb-1.5 text-base leading-snug text-brasa-texto">
          <span
            aria-hidden="true"
            className="mt-[0.4em] size-2 shrink-0 rounded-full bg-brasa"
          />
          <span className="line-clamp-2 min-w-0">
            <span className="font-semibold">
              {chat.interes === "negociando" ? "Cerca de comprar" : "Con interés"}
            </span>
            {chat.interes_motivo && (
              <span className="text-tinta-2"> · {chat.interes_motivo}</span>
            )}
          </span>
        </p>
      )}

      {!chat.venta_at && (
        <div className="flex items-center gap-2 px-3 pt-1 pb-2.5 lg:px-4">
          <SelectorEtiquetas
            etiquetas={chat.etiquetas ?? []}
            onCambio={onEtiqueta}
          />
          <BotonRetomar agendado={Boolean(chat.retomar_el)} onClick={onRetomar} />
          {!ventaSugerida(chat) && (
            <BotonVenta onClick={onVenta} className="flex-1 md:ml-auto md:flex-none" />
          )}
        </div>
      )}

      <SugerenciaVenta chat={chat} onVenta={onVenta} onTodaviaNo={onTodaviaNo} />

      <BandaVenta chat={chat} onCorregir={onVenta} />
      <BandaRetomar chat={chat} onCambiar={onRetomar} />
      <TarjetaPerdido chat={chat} onRecuperar={() => onEtiqueta([])} />

      {chat.atencion && (
        <div className="flex items-center gap-3 border-t border-brasa/40 bg-brasa-fondo py-2 pr-3 pl-4">
          <IconoAtencion className="shrink-0 text-brasa-texto" />
          <p className="min-w-0 flex-1 leading-snug">
            <span className="block font-semibold text-brasa-texto">
              Para Claudia
            </span>
            {chat.atencion_motivo && (
              <button
                type="button"
                onClick={() => setMotivoEntero((v) => !v)}
                aria-expanded={motivoEntero}
                className={`text-left text-base ${motivoEntero ? "block" : "line-clamp-2"}`}
              >
                {chat.atencion_motivo}
              </button>
            )}
          </p>
          <Boton onClick={onAtendido} className="shrink-0">
            Ya lo atendí
          </Boton>
        </div>
      )}
    </header>
  );
}

function InterruptorBot({
  activo,
  onCambio,
}: {
  activo: boolean;
  onCambio: (activo: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label="El bot contesta en este chat"
      onClick={() => onCambio(!activo)}
      className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-1.5 hover:bg-alta"
    >
      <span
        className={`text-base font-semibold ${activo ? "text-tinta" : "text-tinta-2"}`}
      >
        Bot
      </span>
      <span
        aria-hidden="true"
        className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors duration-150 ${
          activo ? "border-brasa bg-brasa" : "border-control bg-alta"
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 size-[22px] rounded-full transition-transform duration-200 ease-salida ${
            activo ? "translate-x-5 bg-sobre-brasa" : "bg-tinta-2"
          }`}
        />
      </span>
    </button>
  );
}

function SelectorEtiquetas({
  etiquetas,
  onCambio,
}: {
  etiquetas: Etiqueta[];
  onCambio: (etiquetas: Etiqueta[]) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const opciones = ETIQUETAS.filter((e) => e.valor !== "vendido");
  const puestas = opciones.filter((e) => etiquetas.includes(e.valor));

  useEffect(() => {
    if (!abierto) return;
    function fuera(ev: PointerEvent) {
      if (!raiz.current?.contains(ev.target as Node)) setAbierto(false);
    }
    function tecla(ev: globalThis.KeyboardEvent) {
      if (ev.key === "Escape") setAbierto(false);
    }
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  function alternar(valor: Etiqueta) {
    onCambio(
      etiquetas.includes(valor)
        ? etiquetas.filter((e) => e !== valor)
        : [...etiquetas, valor],
    );
  }

  return (
    <div ref={raiz} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-control pr-2.5 pl-3.5 font-semibold text-tinta-2 transition-colors duration-150 hover:text-tinta"
      >
        {puestas.length > 0 && (
          <span aria-hidden="true" className="flex shrink-0 -space-x-1">
            {puestas.slice(0, 3).map((e) => (
              <span
                key={e.valor}
                className={`size-3 rounded-full ring-2 ring-placa ${COLOR_ETIQUETA[e.valor].split(" ")[0]}`}
              />
            ))}
          </span>
        )}
        <span className="truncate text-tinta [overflow-wrap:normal]">
          {puestas.length === 0
            ? "Etiquetas"
            : puestas.length === 1
              ? puestas[0].nombre
              : `${puestas[0].nombre} +${puestas.length - 1}`}
        </span>
        <IconoAbajo
          tam={18}
          className={`shrink-0 transition-transform duration-150 ${abierto ? "rotate-180" : ""}`}
        />
      </button>
      {abierto && (
        <ul
          role="listbox"
          aria-multiselectable="true"
          aria-label="Etiquetas de la charla"
          className="absolute top-full left-0 z-30 mt-2 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-linea bg-placa p-1.5 shadow-lg"
        >
          {opciones.map((e) => {
            const puesta = etiquetas.includes(e.valor);
            return (
              <li key={e.valor} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={puesta}
                  onClick={() => alternar(e.valor)}
                  className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left font-semibold text-tinta transition-colors duration-150 hover:bg-alta"
                >
                  <span
                    aria-hidden="true"
                    className={`grid size-5 shrink-0 place-items-center rounded-md border ${
                      puesta
                        ? "border-transparent bg-brasa text-sobre-brasa"
                        : "border-control"
                    }`}
                  >
                    {puesta && <IconoTilde tam={14} />}
                  </span>
                  <span className="flex-1">{e.nombre}</span>
                </button>
              </li>
            );
          })}
          {etiquetas.length > 0 && (
            <li role="presentation" className="mt-1 border-t border-linea pt-1">
              <button
                type="button"
                onClick={() => {
                  onCambio([]);
                  setAbierto(false);
                }}
                className="flex min-h-11 w-full items-center rounded-xl px-3 text-left text-tinta-2 hover:bg-alta"
              >
                Sacar todas
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
