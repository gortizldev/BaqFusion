import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CircleAlert, Send, Square, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAppContext } from '@/app/providers/AppContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ApiError, getApiBaseUrl } from '@/services/apiClient';
import { useCopilotSession } from './CopilotSession';
import { EvidenceCard } from './EvidenceCard';
import { fetchCopilotStatus, MAX_MESSAGE, sendCopilotMessage, type CopilotStatus } from './copilotService';

const suggestions = [
  '¿Qué muestran los indicadores de riesgo de ZI-01?',
  '¿Qué medidas propone el plan preventivo de ZI-01?',
  '¿Qué pasó en las alertas de lluvia de ZI-01 en septiembre de 2026?',
  '¿Qué limitaciones tienen los resultados del laboratorio ML?',
];

export function CopilotPage() {
  const { role, officialToken, setOfficialToken, clearOfficialToken } = useAppContext();
  const [accessError, setAccessError] = useState('');
  const [credential, setCredential] = useState('');

  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">BAQ Copilot</h1>
        <p className="max-w-2xl text-muted-foreground">
          Consulta el riesgo territorial, los planes y los escenarios de BAQ Fusion con evidencia de sus motores.
        </p>
      </header>
      {role !== 'funcionario' ? (
        <Card>
          <CardContent>
            <p>BAQ Copilot requiere acceso de funcionario.</p>
            <Link to="/consulta-publica" className="mt-2 inline-flex min-h-12 items-center rounded text-primary underline focus-visible:outline-2 focus-visible:outline-ring">
              Abrir la consulta pública
            </Link>
          </CardContent>
        </Card>
      ) : officialToken ? (
        <Conversation key={officialToken} token={officialToken} onUnauthorized={() => {
          setAccessError('La credencial de funcionario es inválida o dejó de ser válida.');
          clearOfficialToken();
        }} />
      ) : (
        <Card className="max-w-lg">
          <CardContent>
            <form className="grid gap-3" onSubmit={(event) => {
              event.preventDefault();
              if (!credential.trim()) return;
              setOfficialToken(credential);
              setCredential('');
              setAccessError('');
            }}>
              <label htmlFor="copilot-credential" className="font-medium">Credencial de funcionario</label>
              <Input id="copilot-credential" name="credencial" type="password" autoComplete="off"
                className="min-h-12" required value={credential} onChange={(event) => setCredential(event.target.value)} />
              <p role="alert" className={accessError ? 'text-sm text-destructive' : 'sr-only'}>{accessError}</p>
              <Button type="submit" className="min-h-12 justify-self-start">Validar acceso</Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Conversation({ token, onUnauthorized }: { token: string; onUnauthorized: () => void }) {
  const { turns, record, clear } = useCopilotSession();
  const [status, setStatus] = useState<CopilotStatus>();
  const [check, setCheck] = useState(0);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const input = useRef<HTMLTextAreaElement>(null);
  const active = useRef<AbortController>(null);
  const onRejected = useRef(onUnauthorized);
  useEffect(() => { onRejected.current = onUnauthorized; }, [onUnauthorized]);

  useEffect(() => {
    const controller = new AbortController();
    fetchCopilotStatus(token, controller.signal).then((next) => {
      if (!controller.signal.aborted) setStatus(next);
    }).catch((failure: unknown) => {
      if (controller.signal.aborted) return;
      if (failure instanceof ApiError && failure.status === 401) onRejected.current();
      else setError(failure instanceof Error ? failure.message : 'No se pudo consultar el estado de Copilot.');
    });
    return () => controller.abort();
  }, [token, check]);

  useEffect(() => () => active.current?.abort(), []);

  const canSend = status && ['disponible', 'sin_verificar', 'no_disponible'].includes(status.estado);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = message.trim();
    if (!question || !canSend || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setError('');
    setNotice('');
    try {
      const reply = await sendCopilotMessage(token, question, turns.slice(-3).map((turn) => turn.question), controller.signal);
      if (controller.signal.aborted) return;
      record({ question, reply });
      setMessage('');
      setStatus((previous) => previous && { ...previous, estado: 'disponible', mensaje: 'QVAC disponible.' });
      setNotice('Respuesta añadida a la conversación.');
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (failure instanceof ApiError && failure.status === 401) onRejected.current();
      else {
        if (failure instanceof ApiError && [502, 503, 504].includes(failure.status)) {
          setStatus((previous) => previous && {
            ...previous, estado: 'no_disponible', mensaje: 'No se completó la última consulta. Puedes reintentar.',
          });
        }
        setError(failure instanceof Error ? failure.message : 'No se pudo enviar la consulta.');
      }
    } finally {
      if (active.current === controller) {
        active.current = null;
        setPending(false);
      }
    }
  }

  function cancel() {
    active.current?.abort();
    active.current = null;
    setPending(false);
    setNotice('Consulta cancelada.');
    input.current?.focus();
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <Card className="min-w-0 overflow-hidden">
        <section aria-labelledby="copilot-conversation" className="flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-6">
            <h2 id="copilot-conversation" className="font-semibold">Conversación</h2>
            <Button variant="ghost" className="min-h-12" disabled={pending || !turns.length} onClick={() => {
              clear();
              setNotice('Conversación borrada.');
              input.current?.focus();
            }}>
              <Trash2 aria-hidden="true" /> Borrar conversación
            </Button>
          </div>
          {turns.length > 0 && (
            <ol className="grid gap-5 px-4 py-5 sm:px-6">
              {turns.map(({ question, reply }) => (
                <li key={reply.id_solicitud} className="grid gap-3">
                  <div className="w-fit max-w-[95%] justify-self-end rounded-xl bg-secondary px-4 py-3">
                    <p className="mb-1 text-xs font-semibold">Tú</p>
                    <p className="whitespace-pre-wrap break-words text-sm">{question}</p>
                  </div>
                  <div className="min-w-0 rounded-xl border border-border bg-background px-4 py-3">
                    <p className="mb-1 text-xs font-semibold">BAQ Copilot</p>
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{reply.respuesta}</p>
                    {reply.evidencias.length > 0 && (
                      <ul aria-label="Evidencias consultadas" className="mt-4 grid gap-2">
                        {reply.evidencias.map((evidence) => (
                          <li key={evidence.id}><EvidenceCard evidence={evidence} /></li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-3 break-all text-xs text-muted-foreground">Solicitud {reply.id_solicitud}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
          <form method="post" action={`${getApiBaseUrl()}/copilot/chat`}
            className="grid gap-3 border-t border-border px-4 py-4 sm:px-6" onSubmit={submit}>
            <label htmlFor="copilot-message" className="font-medium">Tu consulta</label>
            <Textarea id="copilot-message" name="mensaje" ref={input} aria-describedby="copilot-privacy"
              className="min-h-28 resize-y text-base" maxLength={MAX_MESSAGE} required readOnly={pending}
              value={message} onChange={(event) => setMessage(event.target.value)} />
            <p id="copilot-privacy" className="text-xs text-muted-foreground">
              Los datos del reto son sintéticos. Evita incluir nombres, teléfonos o credenciales en la consulta.
            </p>
            <p role="alert" className={error ? 'flex items-start gap-2 text-sm text-destructive' : 'sr-only'}>
              {error && <><CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{error}</>}
            </p>
            {pending && (
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <progress aria-label="Procesando consulta" className="h-1.5 w-20 accent-primary" />
                Consultando motores y QVAC…
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" className="min-h-12" disabled={!canSend || pending}>
                <Send aria-hidden="true" /> Enviar consulta
              </Button>
              {pending && (
                <Button variant="outline" className="min-h-12" onClick={cancel}>
                  <Square aria-hidden="true" /> Cancelar consulta
                </Button>
              )}
            </div>
            <p role="status" className="sr-only">{notice}</p>
          </form>
        </section>
      </Card>
      <aside aria-label="Ayuda para la consulta" className="grid gap-4">
        <Card>
          <CardContent className="grid gap-2">
            <h2 className="text-sm font-semibold">Estado del servicio</h2>
            <p className="text-sm text-muted-foreground">{status?.mensaje ?? (error ? 'Estado sin confirmar.' : 'Comprobando disponibilidad…')}</p>
            <Button variant="outline" className="min-h-12 justify-self-start" disabled={pending} onClick={() => {
              setError('');
              setCheck((previous) => previous + 1);
            }}>Actualizar estado</Button>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="grid gap-2">
            <h2 className="text-sm font-semibold">Preguntas sugeridas</h2>
            {suggestions.map((question) => (
              <Button key={question} variant="outline" disabled={pending}
                className="min-h-12 justify-start whitespace-normal text-left font-normal" onClick={() => {
                  setMessage(question);
                  input.current?.focus();
                }}>{question}</Button>
            ))}
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}
