// The subset of CoreGraphics used by the PawShift rig. Pose, contour extraction,
// contact tests and shadow projection all stay in Swift. Coordinates are logical
// points with +y down. A frame crosses into JS as one packed list of operations.
struct CGPoint: Equatable {
  var x: Double, y: Double
  static let zero = CGPoint(x: 0, y: 0)
  func applying(_ m: CGAffineTransform) -> Self {
    Self(x: x * m.a + y * m.c + m.tx, y: x * m.b + y * m.d + m.ty)
  }
}
struct CGAffineTransform {
  var a: Double, b: Double, c: Double, d: Double, tx: Double, ty: Double
}
extension CGAffineTransform {
  init(scaleX: Double, y: Double) { self.init(a: scaleX, b: 0, c: 0, d: y, tx: 0, ty: 0) }
}
struct CGRect: Equatable {
  var x: Double, y: Double, width: Double, height: Double
  static let zero = CGRect(x: 0, y: 0, width: 0, height: 0)
  var minX: Double { x }
  var minY: Double { y }
  var maxX: Double { x + width }
  var maxY: Double { y + height }
  var midX: Double { x + width / 2 }
  var midY: Double { y + height / 2 }
  func contains(_ p: CGPoint) -> Bool { p.x >= minX && p.y >= minY && p.x < maxX && p.y < maxY }
  var integral: Self {
    Self(
      x: x.rounded(.down), y: y.rounded(.down), width: maxX.rounded(.up) - x.rounded(.down),
      height: maxY.rounded(.up) - y.rounded(.down))
  }
  func insetBy(dx: Double, dy: Double) -> Self {
    Self(x: x + dx, y: y + dy, width: width - 2 * dx, height: height - 2 * dy)
  }
  func applying(_ m: CGAffineTransform) -> Self {
    let p = CGPoint(x: x, y: y).applying(m)
    return Self(x: p.x, y: p.y, width: width * m.a, height: height * m.d)
  }
}
struct CGColor: Equatable {
  var srgbRed: Double, green: Double, blue: Double, alpha: Double
  var rgb: Float {
    Float(
      Int((srgbRed * 255).rounded()) * 65536 + Int((green * 255).rounded()) * 256
        + Int((blue * 255).rounded()))
  }
}
enum Edge { case round }
enum Rule { case evenOdd, winding }
typealias CGMutablePath = CGPath
class CGPath {
  var words = [Float]()
  init() {}
  private(set) var ellipse: CGRect?
  init(ellipseIn r: CGRect, transform: CGAffineTransform?) { ellipse = r }
  func addEllipse(in r: CGRect) {
    words += [21, Float(r.midX), Float(r.midY), Float(r.width / 2), Float(r.height / 2)]
  }
  func move(to p: CGPoint) { words += [1, Float(p.x), Float(p.y)] }
  func addLine(to p: CGPoint) { words += [2, Float(p.x), Float(p.y)] }
  func addQuadCurve(to p: CGPoint, control a: CGPoint) {
    words += [3, Float(a.x), Float(a.y), Float(p.x), Float(p.y)]
  }
  func addCurve(to p: CGPoint, control1 a: CGPoint, control2 b: CGPoint) {
    words += [4, Float(a.x), Float(a.y), Float(b.x), Float(b.y), Float(p.x), Float(p.y)]
  }
  func closeSubpath() { words.append(5) }
  func addLines(between points: [CGPoint]) {
    if let p = points.first { move(to: p) }
    for p in points.dropFirst() { addLine(to: p) }
  }
  // The head outline consists exclusively of curves and line segments.
  func copy(using m: inout CGAffineTransform) -> CGPath? {
    let out = CGPath()
    out.words = words
    var i = 0
    while i < words.count {
      let count = [0, 1, 1, 2, 3, 0][Int(words[i])]
      i += 1
      for _ in 0..<count {
        let p = CGPoint(x: Double(words[i]), y: Double(words[i + 1])).applying(m)
        out.words[i] = Float(p.x)
        out.words[i + 1] = Float(p.y)
        i += 2
      }
    }
    return out
  }
}
final class CGContext: CGPath {
  func addPath(_ p: CGPath) { words += p.words }
  func beginPath() { words.append(6) }
  func closePath() { closeSubpath() }
  func saveGState() { words.append(7) }
  func restoreGState() { words.append(8) }
  func translateBy(x: Double, y: Double) { words += [9, Float(x), Float(y)] }
  func scaleBy(x: Double, y: Double) { words += [10, Float(x), Float(y)] }
  func rotate(by a: Double) { words += [11, Float(a)] }
  func setAlpha(_ a: Double) { words += [12, Float(a)] }
  func setFillColor(_ c: CGColor) { words += [13, c.rgb, Float(c.alpha)] }
  func setStrokeColor(_ c: CGColor) { words += [14, c.rgb, Float(c.alpha)] }
  func setLineWidth(_ w: Double) { words += [15, Float(w)] }
  func setLineCap(_ e: Edge) { words.append(16) }
  func setLineJoin(_ e: Edge) { words.append(17) }
  func fillPath(using rule: Rule = .winding) { words += [18, rule == .evenOdd ? 1 : 0] }
  func strokePath() { words.append(19) }
  func clip(using rule: Rule = .winding) { words += [20, rule == .evenOdd ? 1 : 0] }
  func fillEllipse(in r: CGRect) {
    beginPath()
    addEllipse(in: r)
    fillPath()
  }
  func strokeEllipse(in r: CGRect) {
    beginPath()
    addEllipse(in: r)
    strokePath()
  }
  func addRect(_ r: CGRect) {
    words += [22, Float(r.x), Float(r.y), Float(r.width), Float(r.height)]
  }
  func fill(_ r: CGRect) {
    beginPath()
    addRect(r)
    fillPath()
  }
  func addArc(
    center: CGPoint, radius: Double, startAngle: Double, endAngle: Double, clockwise: Bool
  ) {
    words += [
      23, Float(center.x), Float(center.y), Float(radius), Float(startAngle), Float(endAngle),
      clockwise ? 1 : 0,
    ]
  }
  func shadow(_ image: Shadow, _ x: Double, _ y: Double, _ step: Double) {
    // The buffer belongs to the rig until the next update.
    words += [
      24, Float(UInt(bitPattern: image.data) / 4), Float(image.w), Float(image.h), Float(x),
      Float(y * SE), Float(step),
    ]
  }
}
final class Shadow {
  let w: Int, h: Int, data: UnsafeMutableRawPointer
  init(_ w: Int, _ h: Int) {
    self.w = w
    self.h = h
    data = .allocate(byteCount: w * h * 4, alignment: 16)
    data.initializeMemory(as: UInt8.self, repeating: 0, count: w * h * 4)
  }
  deinit { data.deallocate() }
}
