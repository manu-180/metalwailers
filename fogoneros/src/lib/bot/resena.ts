import { primerNombre } from './salida';

// Perfil de Google de Fogoneros MW (Av. Perón 4187, Benavídez). El place id sale del id de Maps
// 0x95bca39185929157:0x8d531faf41445cf4, verificado el 17/12 abriendo
// google.com/maps/place/?q=place_id:<este id>. null apaga el pedido de reseña sin tocar el resto.
export const PLACE_ID_GOOGLE: string | null = 'ChIJV5GShZGjvJUR9FxEQa8fU40';

export const linkDeResena = (placeId: string) => `https://search.google.com/local/writereview?placeid=${placeId}`;

export function textoDeResena(nombre: string | null | undefined, compro: boolean, link: string): string {
  const quien = primerNombre(nombre);
  const saludo = compro
    ? `Gracias por elegirnos${quien ? `, ${quien}` : ''}!`
    : `Gracias por escribirnos${quien ? `, ${quien}` : ''}!`;
  const pedido = compro
    ? 'Cuando lo estrenes, nos ayudás un montón si nos dejás tu opinión en Google'
    : 'Si te gustó cómo te atendimos, nos ayudás un montón dejándonos tu opinión en Google';
  return `${saludo} ${pedido}: ${link}`;
}
