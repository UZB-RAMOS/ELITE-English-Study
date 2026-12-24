/** Names of drivers that let the processor do the work of a graphics card. Chrome on Linux does not count them as slow, so they are told by name. */
export const SOFTWARE = /swiftshader|llvmpipe|softpipe|basic render/i;

export const drawsInSoftware = (context: WebGL2RenderingContext): boolean => {
  const info = context.getExtension('WEBGL_debug_renderer_info');
  return SOFTWARE.test(String(context.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER)));
};
