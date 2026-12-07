import { Button, Divider, Form, Grid, InputNumber, Modal, Space, Switch, Table, Tooltip, Typography } from '@arco-design/web-react';
import useWatch from '@arco-design/web-react/es/Form/hooks/useWatch';
import { IconCopy, IconDelete, IconEdit, IconPlus, IconQuestionCircle, IconSave } from '@arco-design/web-react/icon';
import { cloneDeep, reverse } from 'lodash';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AmpTrialHtml, AT, uid as Uid } from '../data/ampTypes';
import { uid } from '../data/uid';
import { DeepPartial, getTrialBackgroundColor } from '../util/util';
import ATPageResponseConfig from './ATPageResponseConfig';
import FreeformElementControl from './freeformElementControl';
import FreeformElementInternal, { printDisplaySrc } from './freeformElementInternal';
import FreeformLayersEditor from './freeformLayersEditor';
import FreeformPropertyPanel from './freeformPropertyPanel';
import { SwapSwitch } from './swapSwitch';
import { FreeformElementPreviewInternal } from './freeformElementPreviewInternal';
import { ATPageResponseSelectedOutputs } from './ATPageResponseSelectedOutputs';


// Using "transform" to the whole editor will cause rendering issues

const { Item } = Form;
const { Row, Col } = Grid;
const { Text, Title } = Typography;

const DEFAULT_CANVAS_WIDTH = 1000;
const DEFAULT_CANVAS_HEIGHT = 750;

let GLOBAL_IS_PREVIEW_ENABLED = true;

export interface FreeformEditorProps {
  field: string; // advancedTimeline.pages[${page}].freeformDisplays
  page: number;
}

export default function FreeformEditor({ field, page }: FreeformEditorProps) {
  const [isFullEditorOpen, setIsFullEditorOpen] = useState(false);
  const { form } = Form.useFormContext();
  const elementsWatch = useWatch(`${field}.elements`, form) as AT.FreeformLayout.CanvasElementTree | undefined;
  const elementsTableData = elementsWatch?.children?.map(node => ({
    key: node.data?.uid,
    name: node.data?.name,
    displaySrcString: printDisplaySrc(node.data?.displayItem.displaySrc),
  }));


  return (
    <Space align='start'>
      <Button icon={<IconEdit />} type='primary' onClick={() => setIsFullEditorOpen(true)}>Open Editor</Button>
      <div>
        <Table
          data={elementsTableData}
          size='small'
          showHeader={false}
          columns={[{ title: 'Name', dataIndex: 'name' }, { title: 'Display Item', dataIndex: 'displaySrcString' }]}
          scroll={{ y: 200 }}
          pagination={false}
        />
      </div>
      {
        createPortal(
          <Modal
            simple
            alignCenter
            style={{ width: '100%', height: '100vh', overflowY: 'hidden', padding: 0 }}
            title={null}
            footer={null}
            visible={isFullEditorOpen}
            onOk={() => setIsFullEditorOpen(false)}
            onCancel={() => setIsFullEditorOpen(false)}
            autoFocus={false}
            focusLock={true}
          >
            <FreeformFullEditor field={field} page={page} visible={isFullEditorOpen} closeEditor={() => setIsFullEditorOpen(false)} />
          </Modal>,
          document.body
        )
      }
    </Space>
  )
}

export interface FreeformFullEditorProps {
  field: string;
  page: number;
  visible: boolean;
  closeEditor?: () => void;
}
export function FreeformFullEditor({ field, page, visible, closeEditor }: FreeformFullEditorProps) {

  const [isPreviewEnabled, _setIsPreviewEnabled] = useState(() => GLOBAL_IS_PREVIEW_ENABLED);
  const setIsPreviewEnabled = (v: boolean) => {
    GLOBAL_IS_PREVIEW_ENABLED = v;
    _setIsPreviewEnabled(v);
  };

  // Canvas size
  const { form } = Form.useFormContext();
  const canvasWidthWatch = useWatch(`${field}.width`, form) as number | undefined;
  const canvasHeightWatch = useWatch(`${field}.height`, form) as number | undefined;
  useEffect(() => {
    if (canvasWidthWatch === undefined || canvasHeightWatch === undefined) {
      form.setFieldsValue({
        [`${field}.width`]: DEFAULT_CANVAS_WIDTH,
        [`${field}.height`]: DEFAULT_CANVAS_HEIGHT,
        [`${field}.elements`]: { children: [] } as AT.FreeformLayout.CanvasElementTree,
      });
    }
  }, [canvasWidthWatch, canvasHeightWatch]);
  const canvasWidth = canvasWidthWatch ?? DEFAULT_CANVAS_WIDTH;
  const canvasHeight = canvasHeightWatch ?? DEFAULT_CANVAS_HEIGHT;

  const [selectedElementUids, setSelectedElementUids] = useState<Uid[]>([]);


  // Resize editor to fit container
  const [scale, setScale] = useState(1);
  const ref = useRef<HTMLDivElement>(null)
  // const resize = useDebounceCallback((containerSize: { width?: number }) => {
  //   if (containerSize.width) {
  //     console.log('resize', containerSize.width, canvasWidth);
  //     setScale(Math.min(1, containerSize.width / canvasHeight));
  //   }
  // }, 100);
  // useResizeObserver({
  //   ref,
  //   onResize: resize,
  // });
  // useEffect(() => {
  //   resize({ width: ref.current?.clientWidth });
  // }, [canvasWidth, canvasHeight]);


  // Elements
  const elementsWatch = useWatch(`${field}.elements`, form) as AT.FreeformLayout.CanvasElementTree | undefined;
  const elements = useMemo(() =>
    elementsWatch?.children?.map(node => node.data).filter((e): e is AT.FreeformLayout.ElementDisplayItem => !!e) ?? [],
    [elementsWatch]);
  const setElements = useCallback((newElements: AT.FreeformLayout.ElementDisplayItem[]) => {
    form.setFieldValue(`${field}.elements.children`, newElements.map(e => ({ data: e })));
  }, [form, field]);
  const addElement = (element: AT.FreeformLayout.ElementDisplayItem) => {
    const newElements = [element, ...elements]; // add at top
    setElements(newElements);
  };
  const removeElements = (uids: number[]) => {
    const newElements = elements.filter(e => !uids.includes(e.uid));
    setElements(newElements);
  };
  const cloneElement = (element: AT.FreeformLayout.ElementDisplayItem): AT.FreeformLayout.ElementDisplayItem => {
    const newElement = { ...cloneDeep(element), uid: uid(), name: `${element.name} copy` };
    // add to above the original element
    const indexOfCloned = elements.findIndex(e => e.uid === element.uid);
    const newElements = [...elements];
    newElements.splice(indexOfCloned, 0, newElement);
    setElements(newElements);
    return newElement;
  };
  const patchElement = (element: AT.FreeformLayout.ElementDisplayItem, updates: DeepPartial<AT.FreeformLayout.ElementDisplayItem>) => {
    const updatedElement = mergeOverrideArray(element, updates) as AT.FreeformLayout.ElementDisplayItem;
    const newElements = elements.map(e => e.uid === element.uid ? updatedElement : e);
    setElements(newElements);
  };
  const updateElement = (newElement: AT.FreeformLayout.ElementDisplayItem) => {
    const newElements = elements.map(e => e.uid === newElement.uid ? newElement : e);
    setElements(newElements);
  };



  // Focus
  useEffect(() => {
    if (!visible || elements.some(element => selectedElementUids.includes(element.uid))) return;
    if (elements.length) setSelectedElementUids([elements[0].uid]);
    else if (selectedElementUids.length) setSelectedElementUids([]);
  }, [visible, elements, selectedElementUids]);

  const onClickElement = (e: React.MouseEvent<Element, MouseEvent>, element: AT.FreeformLayout.ElementDisplayItem) => {
    setSelectedElementUids([element.uid]);
    e.stopPropagation();
  };
  const selectedElements = elements.filter(e => selectedElementUids.includes(e.uid));
  const selectedElement: AT.FreeformLayout.ElementDisplayItem | null =
    (selectedElements.length === 1 && Object.hasOwn(selectedElements[0], 'displayItem')) ?
      (selectedElements[0] as AT.FreeformLayout.ElementDisplayItem)
      :
      null;
  // TODO: update when we have tree-shape elements
  const selectedElementField = selectedElement ? `${field}.elements.children[${elements.findIndex(e => e.uid === selectedElement.uid)}].data` : null;
  const selectedElementControlRef = useRef<{ updateRect: () => void }>(null);

  // Control panel
  const onClickAddElement = () => {
    const newElementUid = uid();
    addElement({
      uid: newElementUid,
      name: getNewElementName(elements.map(e => e.name)),
      boxStyle: {
        x: 0,
        y: 0,
        width: 250,
        height: 250,
        rotate: 0,
      },
      displayItem: {
        displaySrc: ['blank'],
        swap: false,
        bindKeyboard: [],
        mouseClick: false,
        mouseClickAccuratePoint: false,
      },
    });
    // focus on the new element
    setSelectedElementUids([newElementUid]);
  };

  const onClickDeleteElement = () => {
    if (selectedElementUids.length) {
      removeElements(selectedElementUids);
      // Select next element, so that user can click delete repeatedly
      const firstUid = selectedElementUids[0];
      const firstIndex = elements.findIndex(e => e.uid === firstUid);
      const nextElement = elements.slice(firstIndex + 1).find(e => e.uid !== firstUid)
        ?? elements.slice(0, firstIndex).reverse().find(e => e.uid !== firstUid);
      setSelectedElementUids(nextElement ? [nextElement.uid] : []);
    }
  };

  const onClickCloneElement = () => {
    if (selectedElement) {
      const newElement = cloneElement(selectedElement);
      // focus on the new element
      setSelectedElementUids([newElement.uid]);
    }
  }

  // a text in the middle and 2 buttons on the right
  const title = (
    <Row style={{ alignItems: 'center', margin: '0 20px' }}>
      <Col offset={6} span={12} style={{ textAlign: 'center' }}>
        <Title heading={6} style={{ margin: '1em 0' }}>Page #{page + 1}</Title>
      </Col>
      <Col span={6} style={{ textAlign: 'right' }}>
        <Space>
          {/* <Button onClick={() => window.confirm('Your edits will be discarded. Continue?') && setIsFullEditorOpen(false)}>
            Discard changes
          </Button> */}
          <Button icon={<IconSave />} type='primary' onClick={() => closeEditor?.()}>
            Save & Close
          </Button>
        </Space>
      </Col>
    </Row>
  );

  const controlPanel = (
    <div>
      <Space>
        <Button icon={<IconPlus />} type='primary' onClick={onClickAddElement} />
        <Button icon={<IconCopy />} onClick={onClickCloneElement} />
        <Button icon={<IconDelete />} status='danger' onClick={onClickDeleteElement} />
      </Space>
    </div>
  );


  const elementDisplayItems: AT.FreeformLayout.ElementDisplayItem[] = elements as AT.FreeformLayout.ElementDisplayItem[];
  const trialHtmlWatch = useWatch('params.trialHtml', form) as AmpTrialHtml | undefined;

  // Moveable container
  const moveableContainer = useRef<HTMLDivElement>(null);

  const layoutCanvas = (
    // fixed outer, scaled inner
    <div style={{
      width: canvasWidth * scale,
      height: canvasHeight * scale,
      margin: '0px auto',
      backgroundColor: getTrialBackgroundColor(trialHtmlWatch)
    }}>
      <div style={{
        width: `${canvasWidth * scale}px`,
        height: `${canvasHeight * scale}px`,
        // transform: `scale(${scale})`,
        transformOrigin: 'top left',
        border: '1px solid black',
        boxSizing: 'border-box',
        position: 'relative',
      }}
        ref={moveableContainer}
        onClick={() => setSelectedElementUids([])}
      >
        {
          reverse([...elementDisplayItems]) // TODO: upgrade and use native .toReversed()
            .map(element => (
              <FreeformElementControl
                ref={element.uid === selectedElement?.uid ? selectedElementControlRef : null}
                key={element.uid}
                container={moveableContainer.current}
                containerWidth={canvasWidth}
                containerHeight={canvasHeight}
                scale={scale}
                value={element}
                page={page}
                onPatch={updates => patchElement(element, updates)}
                isFocused={selectedElementUids.includes(element.uid)}
                onClick={e => onClickElement(e, element)}
                children={isPreviewEnabled ? <FreeformElementPreviewInternal value={element} /> : <FreeformElementInternal value={element} />}
              />
            ))
        }
      </div>
    </div>
  );

  return (
    // Make it fullscreen using: no modal title + no modal footer + children 100vh
    <div ref={ref} style={{ width: '100%', height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div>
        {title}
        <Divider style={{ margin: 0 }} />
        <div style={{ padding: '8px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Space>
            <Item layout='inline' style={{ marginBottom: 0 }} >
              {controlPanel}
            </Item>
            <Item label='Width' field={`${field}.width`} layout='inline' style={{ marginBottom: 0 }} >
              <InputNumber suffix='px' />
            </Item>
            <Item label='Height' field={`${field}.height`} layout='inline' style={{ marginBottom: 0 }} >
              <InputNumber suffix='px' />
            </Item>
          </Space>
          <Space>
            <Item label='Preview' layout='inline' style={{ marginBottom: 0 }} >
              <Switch checked={isPreviewEnabled} onChange={setIsPreviewEnabled} />
            </Item>
            <Item label='Editor zoom:' layout='inline' style={{ marginBottom: 0 }} >
              <span>{(scale * 100).toFixed(0)}%</span>
            </Item>
          </Space>
        </div>
      </div>

      <div style={{ flex: 1, minHeight: 0 /* let flex container not fit to this's height */, display: 'flex' }} >
        <div style={{ width: '20em' }}>
          <FreeformLayersEditor elements={elements} setElements={setElements} selectedElementUids={selectedElementUids} setSelectedElementUids={setSelectedElementUids} />
        </div>
        <div style={{ flex: 1, backgroundColor: '#AAA', padding: 20, overflow: 'scroll' }}>
          {layoutCanvas}
        </div>
        <div style={{ width: '20em', minHeight: 0 /* let child's flex container not fit to this's height */, overflowY: 'scroll', overflowX: 'hidden' }}>
          {
            visible && selectedElement && selectedElementField ? (
              <FreeformPropertyPanel elements={elements} page={page} field={selectedElementField} selectedElement={selectedElement} updateElement={updateElement} patchElement={patchElement} />
            ) : null
          }
        </div>
      </div>

      <Row style={{ margin: '0 20px' }}>
        <Col span={12}>
          <ATPageResponseConfig field={`advancedTimeline.pages[${page}]`} />
          <ATPageResponseSelectedOutputs pageIndex={page} />
        </Col>
        <Col span={12}>
          <SwapSwitch field={`advancedTimeline.pages[${page}].swap`} />
          <Space>
            <Item field={`advancedTimeline.pages[${page}].fitScreen`} triggerPropName='checked' noStyle>
              <Switch />
            </Item>
            <Text bold>Fit to screen</Text>
            <Tooltip content='When fitScreen is enabled, TrialHTML blank-space-at-top will be automatically turned off, and fullscreen will be automatically enabled'>
              <IconQuestionCircle />
            </Tooltip>
          </Space>
        </Col>
      </Row>
    </div>
  );
}



type Plain = Record<string, any>;
const isObj = (x: unknown): x is Plain =>
  x !== null && typeof x === "object" && !Array.isArray(x);
/**
 * Deep-merge `b` into `a` (lodash.merge-like),
 * but arrays are **replaced** (not merged).
 * Returns a new object; `a` and `b` are not mutated.
 */
export function mergeOverrideArray<A extends Plain, B extends Plain>(a: A, b: B): A & B {
  const out: Plain = { ...a };
  for (const key of Object.keys(b)) {
    const aVal = (a as Plain)[key];
    const bVal = b[key];
    if (Array.isArray(bVal)) {
      out[key] = bVal.slice(); // replace arrays
    } else if (isObj(bVal)) {
      out[key] = mergeOverrideArray(isObj(aVal) ? aVal : {}, bVal);
    } else {
      out[key] = bVal; // primitives (incl. undefined) just override
    }
  }
  return out as A & B;
}

// export function flattenElementDisplayItems(tree: AT.FreeformLayout.CanvasElementTree): AT.FreeformLayout.ElementDisplayItem[] {
//   return traverseTreeStrict<never, AT.FreeformLayout.ElementDisplayItem, AT.FreeformLayout.ElementDisplayItem[]>(
//     tree as TreeNode<never, AT.FreeformLayout.ElementDisplayItem>,
//     {
//       onVisitLeaf: data => [data],
//       onVisitBranch: (data, children) => children.flat(),
//     }
//   );
// }

// Find the biggest existing "Element N" name, and return "Element (N+1)"
function getNewElementName(existingNames: string[]) {
  let maxIndex = 0;
  for (const name of existingNames) {
    const match = name.match(/^Element (\d+)$/);
    if (match) {
      const index = parseInt(match[1], 10);
      if (index > maxIndex) {
        maxIndex = index;
      }
    }
  }
  return `Element ${maxIndex + 1}`;
}
