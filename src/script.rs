use rquickjs::{Context, Function, Runtime};

pub struct Script {
    ctx: Context,
    _rt: Runtime,
}

impl Script {
    pub fn new(src: &str) -> rquickjs::Result<Self> {
        let rt = Runtime::new()?;
        let ctx = Context::full(&rt)?;
        ctx.with(|c| c.eval::<(), _>(src))?;
        Ok(Self { ctx, _rt: rt })
    }

    pub fn bench(&self) -> rquickjs::Result<f64> {
        self.ctx.with(|c| c.globals().get::<_, Function>("bench")?.call(()))
    }

    pub fn frame(&self, t: f64) -> rquickjs::Result<Vec<f32>> {
        self.ctx.with(|c| c.globals().get::<_, Function>("frame")?.call((t,)))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn main_js_jalan() {
        let s = Script::new(include_str!("../js/main.js")).unwrap();
        assert_eq!(s.frame(1.0).unwrap().len(), 4);
        println!("bench: {:.2} ms/frame", s.bench().unwrap());
    }
}
