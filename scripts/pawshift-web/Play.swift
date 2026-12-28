// Only logical coordinates, gesture IDs and elapsed foreground time cross the
// boundary. In particular there are no global pointer or keyboard listeners.
var clockSeconds = 100.0
private let playground = Playground()
private let stage = playground.stage
private var room = 0
private var packet: UnsafeMutablePointer<Float>?
private let header = 15

@_cdecl("layout")
public func layout(_ w: Double, _ h: Double, _ density: Double, _ skin: Int32, _ calm: Int32) {
  guard w > 40, h > 40, coats.indices.contains(Int(skin)) else { return }
  playground.bounds = CGRect(x: 0, y: 0, width: w, height: h)
  let size = min(1.75, w / 350, h / 250)
  playground.size = size
  stage.reduce(calm != 0)
  stage.config(
    .init(size: size, coat: coats[Int(skin)], yarn: true, sound: false, smooth: true, spot: false))
  stage.layout(w, h, density)
  if !stage.here { stage.setUpPreview() }
}

private let events: [Substring] = [
  "move", "left", "right", "both", "up", "cancel", "scroll", "roam",
]
@_cdecl("event")
public func event(_ kind: Int32, _ x: Double, _ y: Double, _ motionMS: Double) {
  let i = Int(kind)
  if events.indices.contains(i) {
    // Animation steps are capped at 50 ms, but gestures use real elapsed time.
    // A runtime without timestamps supplies NaN and uses the simulation clock.
    playground.handle(events[i], [x, y], motionMS: motionMS.isFinite ? motionMS : nil)
  }
  // No pointer event is needed to start an outing after a quiet page load
  // or a thumbnail demo. Stage still guards naps and active interactions.
  else if i == 8 {
    stage.leavePreview()
  } else if gestures.indices.contains(i - 10) {
    playground.play(gestures[i - 10])
  }
}
@_cdecl("frame")
public func frame(_ dt: Double) -> UnsafeMutablePointer<Float> {
  clockSeconds += dt
  playground.advance(dt)
  stage.root.draw(playground.bounds.height)
  let words = stage.root.canvas.words
  let n = words.count + header
  if room < n {
    packet?.deallocate()
    room = n + 8192
    packet = .allocate(capacity: room)
  }
  let out = packet!
  let meals = stage.idlePlay.meals
  out[0] = Float(n)
  out[1] = Float(Clip.allCases.firstIndex(of: stage.state) ?? 0)
  out[2] = Float(stage.last?.x ?? 0)
  out[3] = Float(stage.last?.y ?? 0)
  out[4] = Float(stage.ballCenter.x)
  out[5] = Float(stage.ballCenter.y)
  for i in 0...1 {
    let p = meals.point(i)
    out[6 + 3 * i] = Float(p.x)
    out[7 + 3 * i] = Float(p.y)
    out[8 + 3 * i] = Float(meals.levels[i])
  }
  out[12] = meals.dragging ? 1 : 0
  out[13] = stage.idlePlay.active ? 1 : 0
  out[14] = stage.isOver ? 1 : 0
  words.withUnsafeBufferPointer { src in
    if let base = src.baseAddress { out.advanced(by: header).update(from: base, count: src.count) }
  }
  return out
}
