interface InlineErrorProps {
  message: string;
}

export default function InlineError({ message }: InlineErrorProps) {
  return (
    <p role="alert" className="text-sm text-destructive">
      {message}
    </p>
  );
}
