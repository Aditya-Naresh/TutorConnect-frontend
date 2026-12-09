import { ArrowLeft, Mic, MicOff, MonitorUp, PhoneOff, Video, VideoOff, Wifi, WifiOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Avatar, Badge, Card, EmptyState, ErrorState, Spinner, Tabs } from "@/components/ui/Display";
import { useConfirm } from "@/components/ui/Modal";
import { ICE_SERVERS } from "@/lib/env";
import { useSession, useSessionMutations } from "@/lib/queries";
import { useSocket } from "@/lib/useSocket";
import { cn } from "@/lib/utils";
import { useMe } from "@/store/auth";
import { Whiteboard, type Stroke, type WhiteboardHandle } from "./Whiteboard";

type RoomMessage =
  | { type: "welcome"; you: number }
  | { type: "peer-joined" | "peer-left"; user: number; name: string }
  | { type: "peer-present"; from: number; name: string }
  | { type: "offer" | "answer"; from: number; sdp: RTCSessionDescriptionInit }
  | { type: "ice"; from: number; candidate: RTCIceCandidateInit }
  | ({ type: "draw"; from: number } & Stroke)
  | { type: "clear" | "end"; from: number; name: string }
  | { type: "media-state"; from: number; audio: boolean; video: boolean };

export function SessionRoomPage() {
  const { id } = useParams();
  const sessionId = Number(id);
  const me = useMe();
  const navigate = useNavigate();
  const { data: session, isLoading, error } = useSession(sessionId);
  const { complete } = useSessionMutations();
  const [confirm, confirmDialog] = useConfirm();

  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const board = useRef<WhiteboardHandle>(null);
  const pc = useRef<RTCPeerConnection | null>(null);
  const localStream = useRef<MediaStream | null>(null);
  const screenTrack = useRef<MediaStreamTrack | null>(null);
  const pendingIce = useRef<RTCIceCandidateInit[]>([]);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const [mediaReady, setMediaReady] = useState(false);
  const [hasCamera, setHasCamera] = useState(false);
  const [hasMic, setHasMic] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [peer, setPeer] = useState<{ id: number; name: string } | null>(null);
  const [peerMedia, setPeerMedia] = useState({ audio: true, video: true });
  const [connState, setConnState] = useState<RTCPeerConnectionState>("new");
  const [hasRemote, setHasRemote] = useState(false);
  const [mobileTab, setMobileTab] = useState<"video" | "board">("video");

  const active = session && (session.status === "ONGOING" || session.status === "SCHEDULED");
  const isTutor = session?.tutor === me.id;

  // 1. Acquire camera/mic once (fall back to audio-only, then nothing: the whiteboard still works).
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    (async () => {
      let stream: MediaStream | null = null;
      for (const constraints of [{ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true }, { audio: true }] as MediaStreamConstraints[]) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          break;
        } catch {
          /* try the next option */
        }
      }
      if (cancelled) {
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }
      if (!stream) toast.warning("Couldn't access your camera or microphone. You can still use the whiteboard.");
      localStream.current = stream;
      setHasCamera(!!stream?.getVideoTracks().length);
      setHasMic(!!stream?.getAudioTracks().length);
      if (localVideo.current && stream) localVideo.current.srcObject = stream;
      setMediaReady(true);
    })();
    return () => {
      cancelled = true;
      localStream.current?.getTracks().forEach((t) => t.stop());
      screenTrack.current?.stop();
      pc.current?.close();
      pc.current = null;
    };
  }, [active]);

  // 2. Signalling socket (connects only after media is ready, so tracks are in the first offer).
  const { status, send } = useSocket<RoomMessage>(`/session/${sessionId}/`, {
    enabled: !!active && mediaReady,
    onMessage: (msg) => {
      queue.current = queue.current.then(() => handle(msg)).catch((e) => console.error("room", e));
    },
  });

  function createPeer() {
    pc.current?.close();
    pendingIce.current = [];
    const conn = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const stream = localStream.current;
    stream?.getTracks().forEach((t) => conn.addTrack(screenTrack.current && t.kind === "video" ? screenTrack.current : t, stream));
    if (!stream?.getAudioTracks().length) conn.addTransceiver("audio", { direction: "recvonly" });
    if (!stream?.getVideoTracks().length) conn.addTransceiver("video", { direction: "recvonly" });
    conn.onicecandidate = (e) => e.candidate && send({ type: "ice", candidate: e.candidate.toJSON() });
    conn.ontrack = (e) => {
      if (remoteVideo.current && e.streams[0]) remoteVideo.current.srcObject = e.streams[0];
      setHasRemote(true);
    };
    conn.onconnectionstatechange = () => setConnState(conn.connectionState);
    pc.current = conn;
    setConnState("new");
    return conn;
  }

  async function flushIce() {
    const conn = pc.current;
    if (!conn?.remoteDescription) return;
    for (const c of pendingIce.current.splice(0)) await conn.addIceCandidate(c).catch(() => undefined);
  }

  async function makeOffer() {
    const conn = createPeer();
    await conn.setLocalDescription(await conn.createOffer());
    send({ type: "offer", sdp: conn.localDescription });
  }

  function announceMedia() {
    send({ type: "media-state", audio: micOn, video: camOn && hasCamera });
  }

  async function handle(msg: RoomMessage) {
    switch (msg.type) {
      case "welcome":
        return;
      case "peer-joined":
        setPeer({ id: msg.user, name: msg.name });
        send({ type: "peer-present" });
        announceMedia();
        // The server keeps no whiteboard state, so whoever stays in the room replays it to the newcomer.
        for (const stroke of board.current?.snapshot() ?? []) send({ type: "draw", ...stroke });
        if (me.id < msg.user) await makeOffer();
        return;
      case "peer-present":
        setPeer({ id: msg.from, name: msg.name });
        announceMedia();
        if (me.id < msg.from) await makeOffer();
        return;
      case "peer-left":
        setPeer(null);
        setHasRemote(false);
        pc.current?.close();
        pc.current = null;
        setConnState("closed");
        return;
      case "offer": {
        const conn = createPeer();
        await conn.setRemoteDescription(msg.sdp);
        await flushIce();
        await conn.setLocalDescription(await conn.createAnswer());
        send({ type: "answer", sdp: conn.localDescription });
        return;
      }
      case "answer":
        if (pc.current && pc.current.signalingState === "have-local-offer") {
          await pc.current.setRemoteDescription(msg.sdp);
          await flushIce();
        }
        return;
      case "ice":
        if (pc.current?.remoteDescription) await pc.current.addIceCandidate(msg.candidate).catch(() => undefined);
        else pendingIce.current.push(msg.candidate);
        return;
      case "draw":
        board.current?.applyRemote({ segs: msg.segs, color: msg.color, size: msg.size });
        return;
      case "clear":
        board.current?.clear();
        return;
      case "media-state":
        setPeerMedia({ audio: msg.audio, video: msg.video });
        return;
      case "end":
        toast.info(`${msg.name} ended the session.`);
        navigate(`/sessions/${sessionId}`, { replace: true });
        return;
    }
  }

  const toggleMic = () => {
    const next = !micOn;
    localStream.current?.getAudioTracks().forEach((t) => (t.enabled = next));
    setMicOn(next);
    send({ type: "media-state", audio: next, video: camOn && hasCamera });
  };
  const toggleCam = () => {
    const next = !camOn;
    localStream.current?.getVideoTracks().forEach((t) => (t.enabled = next));
    setCamOn(next);
    send({ type: "media-state", audio: micOn, video: next });
  };

  const videoSender = () => pc.current?.getSenders().find((s) => s.track?.kind === "video");

  const toggleShare = async () => {
    if (sharing) {
      screenTrack.current?.stop();
      return;
    }
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const track = display.getVideoTracks()[0]!;
      screenTrack.current = track;
      await videoSender()?.replaceTrack(track);
      if (localVideo.current) localVideo.current.srcObject = display;
      setSharing(true);
      track.onended = async () => {
        screenTrack.current = null;
        const cam = localStream.current?.getVideoTracks()[0] ?? null;
        await videoSender()?.replaceTrack(cam);
        if (localVideo.current) localVideo.current.srcObject = localStream.current;
        setSharing(false);
      };
    } catch {
      /* user cancelled */
    }
  };

  const leave = () => navigate(`/sessions/${sessionId}`);
  const endForEveryone = () =>
    confirm({
      title: "End the session for everyone?",
      message: "The session will be marked complete. You can add a summary and a test afterwards.",
      confirmLabel: "End session",
      danger: true,
      onConfirm: async () => {
        send({ type: "end" });
        await complete.mutateAsync({ id: sessionId });
        navigate(`/sessions/${sessionId}`, { replace: true });
        toast.success("Session completed. Add a quick test to check understanding.", {
          action: { label: "Create test", onClick: () => navigate(`/tests/new?session=${sessionId}`) },
        });
      },
    });

  if (isLoading) return <Spinner />;
  if (error || !session) return <ErrorState error={error} />;
  if (!active) {
    return (
      <Card>
        <EmptyState title="This session has ended" description="The room is only open for scheduled or live sessions." action={<Button onClick={leave}>Back to session</Button>} />
      </Card>
    );
  }
  if (session.status === "SCHEDULED" && !isTutor) {
    return (
      <Card>
        <EmptyState title="Waiting for your tutor" description="The room opens as soon as your tutor starts the session. You'll get a notification." action={<Button onClick={leave}>Back to session</Button>} />
      </Card>
    );
  }

  const otherName = peer?.name ?? (isTutor ? session.student_name : session.tutor_name);
  const connected = connState === "connected";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Link to={`/sessions/${sessionId}`} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Back">
          <ArrowLeft className="size-5" />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-lg font-semibold">{session.topic || session.subject_name || "Live session"}</h1>
        <Badge tone={status === "open" ? (peer ? "green" : "amber") : "red"}>
          {status === "open" ? <Wifi className="size-3" /> : <WifiOff className="size-3" />}
          {status !== "open" ? "Reconnecting…" : peer ? (connected ? `With ${peer.name}` : "Connecting video…") : `Waiting for ${otherName}`}
        </Badge>
      </div>

      <Tabs
        className="lg:hidden"
        value={mobileTab}
        onChange={setMobileTab}
        tabs={[
          { value: "video", label: "Video" },
          { value: "board", label: "Whiteboard" },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className={cn("space-y-3", mobileTab !== "video" && "hidden lg:block")}>
          <div className="relative aspect-video overflow-hidden rounded-2xl bg-slate-900">
            <video ref={remoteVideo} autoPlay playsInline className={cn("size-full object-cover", (!hasRemote || !peerMedia.video) && "invisible")} />
            {(!hasRemote || !peerMedia.video) && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-slate-300">
                <Avatar name={otherName} size="xl" />
                <p className="text-sm">{peer ? (peerMedia.video ? "Connecting…" : `${otherName}'s camera is off`) : `Waiting for ${otherName} to join…`}</p>
              </div>
            )}
            {peer && !peerMedia.audio && (
              <span className="absolute top-3 left-3 rounded-full bg-black/60 p-1.5 text-white">
                <MicOff className="size-4" />
              </span>
            )}
            <div className="absolute right-3 bottom-3 aspect-video w-28 overflow-hidden rounded-lg bg-slate-800 ring-2 ring-white/20 sm:w-40">
              <video ref={localVideo} autoPlay playsInline muted className={cn("size-full object-cover", !sharing && "-scale-x-100", (!hasCamera || !camOn) && !sharing && "invisible")} />
              {(!hasCamera || !camOn) && !sharing && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <Avatar name={me.full_name} src={me.profile_pic} size="sm" />
                </div>
              )}
            </div>
          </div>
        </div>
        <Card className={cn("p-3", mobileTab !== "board" && "hidden lg:block")}>
          <Whiteboard ref={board} onStroke={(s) => send({ type: "draw", ...s })} onClear={() => send({ type: "clear" })} />
        </Card>
      </div>

      <div className="safe-bottom sticky bottom-0 z-10 -mx-4 flex items-center justify-center gap-2 border-t border-slate-200 bg-white/90 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
        <Button variant={micOn ? "secondary" : "danger"} size="icon" onClick={toggleMic} disabled={!hasMic} aria-label={micOn ? "Mute" : "Unmute"}>
          {micOn ? <Mic className="size-5" /> : <MicOff className="size-5" />}
        </Button>
        <Button variant={camOn ? "secondary" : "danger"} size="icon" onClick={toggleCam} disabled={!hasCamera} aria-label={camOn ? "Turn camera off" : "Turn camera on"}>
          {camOn ? <Video className="size-5" /> : <VideoOff className="size-5" />}
        </Button>
        {"getDisplayMedia" in (navigator.mediaDevices ?? {}) && (
          <Button variant={sharing ? "primary" : "secondary"} size="icon" onClick={toggleShare} disabled={!hasCamera || !peer} aria-label="Share screen" className="hidden sm:inline-flex">
            <MonitorUp className="size-5" />
          </Button>
        )}
        <span className="mx-1 h-8 w-px bg-slate-200" />
        <Button variant="secondary" onClick={leave}>
          Leave
        </Button>
        {isTutor && (
          <Button variant="danger" icon={<PhoneOff className="size-4" />} onClick={endForEveryone}>
            End<span className="hidden sm:inline"> session</span>
          </Button>
        )}
      </div>
      {confirmDialog}
    </div>
  );
}
