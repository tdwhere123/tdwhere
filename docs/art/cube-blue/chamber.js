import {decode,load,chamber} from './chamber-core.js'
import home from './assets/home.bin'
import train from '../cube-light/assets/train.bin'
import inventoryA from '../cube-light/assets/home.json'
import inventoryB from '../cube-light/assets/train.json'
import sources from 'room-textures'

export async function interiors(){
 const [a,b,tx]=await Promise.all([decode(home,inventoryA),decode(train,inventoryB),load(sources)])
 return [chamber(a,tx,false),chamber(b,tx,true)]
}
