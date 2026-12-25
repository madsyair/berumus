# Store large weights as 16-bit floats (cast back to 32-bit when the model loads).
import onnx, os, numpy as np
from onnx import numpy_helper as nh, helper, TensorProto
for n in ('encoder','decoder','image_resizer'):
    m=onnx.load(n+'.onnx'); g=m.graph; casts=[]
    inputs={i.name for i in g.input}
    for t in g.initializer:
        if t.data_type==TensorProto.FLOAT and np.prod(t.dims)>256 and t.name not in inputs:
            a=nh.to_array(t); assert np.abs(a).max()<6e4
            name=t.name; t.CopyFrom(nh.from_array(a.astype(np.float16), name+'_half'))
            casts.append(helper.make_node('Cast',[name+'_half'],[name],to=TensorProto.FLOAT))
    # constants inside nodes
    for node in g.node:
        if node.op_type=='Constant':
            for a in node.attribute:
                if a.name=='value' and a.t.data_type==1 and np.prod(a.t.dims)>256:
                    v=nh.to_array(a.t); old=node.output[0]
                    a.t.CopyFrom(nh.from_array(v.astype(np.float16))); node.output[0]=old+'_half'
                    casts.append(helper.make_node('Cast',[old+'_half'],[old],to=1))
    nodes=list(g.node); consts=[x for x in nodes if x.op_type=='Constant']; rest=[x for x in nodes if x.op_type!='Constant']
    del g.node[:]; g.node.extend(consts+casts+rest)
    onnx.checker.check_model(m); onnx.save(m,'half/'+n+'.onnx'); print(n, os.path.getsize('half/'+n+'.onnx'), [o.version for o in m.opset_import])
