/** The reason one value is wrong, directly under its input. Link it with `aria-describedby={id}`. */
export default function FieldError({ id, message }: { id?: string; message?: string | null }) {
  return message ? <span id={id} role="alert" className="text-sm font-bold text-destructive">{message}</span> : null;
}
