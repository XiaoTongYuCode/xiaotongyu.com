// Retain the prop display lists between frames, just as Stage caches patches.
// Only the moving layers need new paths. Layers have no native window or input.
struct Stretch { var m11 = 1.0, m22 = 1.0 }
let CATransform3DIdentity = Stretch()
func CATransform3DMakeScale(_ x: Double, _ y: Double, _ z: Double) -> Stretch {
  Stretch(m11: x, m22: y)
}
typealias CAShapeLayer = CALayer
final class CALayer {
  var zPosition = 0.0, opacity: Float = 1, isHidden = false, position = CGPoint.zero
  var transform = Stretch(), path: CGPath?, fillColor = rgb(0), strokeColor = rgb(0),
    lineWidth = 0.0
  let canvas = CGContext()
  private var layers = [CALayer]()
  private weak var parent: CALayer?
  func addSublayer(_ l: CALayer) {
    layers.append(l)
    l.parent = self
  }
  func removeFromSuperlayer() { parent?.layers.removeAll { $0 === self } }
  func draw(_ height: Double) {
    canvas.words.removeAll(keepingCapacity: true)
    for l in layers.sorted(by: { $0.zPosition < $1.zPosition }) where !l.isHidden && l.opacity > 0 {
      canvas.saveGState()
      canvas.setAlpha(Double(l.opacity))
      if let box = l.path?.ellipse {
        let r = CGRect(
          x: l.position.x + box.minX, y: height - l.position.y - box.maxY, width: box.width,
          height: box.height)
        canvas.setFillColor(l.fillColor)
        canvas.fillEllipse(in: r)
        canvas.setStrokeColor(l.strokeColor)
        canvas.setLineWidth(l.lineWidth)
        canvas.strokeEllipse(in: r)
      } else {
        if l.transform.m11 != 1 || l.transform.m22 != 1 {
          canvas.translateBy(x: l.position.x, y: l.position.y)
          canvas.scaleBy(x: l.transform.m11, y: l.transform.m22)
          canvas.translateBy(x: -l.position.x, y: -l.position.y)
        }
        canvas.addPath(l.canvas)
      }
      canvas.restoreGState()
    }
  }
}
final class Patch {
  let layer = CALayer()
  init() { layer.isHidden = true }
  func paint(
    _ box: CGRect, _ density: Double, _ h: Double, anchor: CGPoint, _ draw: (CGContext) -> Void
  ) {
    layer.position = CGPoint(
      x: box.minX + anchor.x * box.width, y: box.minY + anchor.y * box.height)
    layer.canvas.words.removeAll(keepingCapacity: true)
    draw(layer.canvas)
  }
  func free() {
    layer.isHidden = true
    layer.canvas.words.removeAll()
  }
}
