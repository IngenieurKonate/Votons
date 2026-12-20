// SPDX-License-Identifier: GPL-3.0
/*
    Copyright 2021 0KIMS association.

    This file is generated with [snarkJS](https://github.com/iden3/snarkjs).

    snarkJS is a free software: you can redistribute it and/or modify it
    under the terms of the GNU General Public License as published by
    the Free Software Foundation, either version 3 of the License, or
    (at your option) any later version.

    snarkJS is distributed in the hope that it will be useful, but WITHOUT
    ANY WARRANTY; without even the implied warranty of MERCHANTABILITY
    or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public
    License for more details.

    You should have received a copy of the GNU General Public License
    along with snarkJS. If not, see <https://www.gnu.org/licenses/>.
*/

pragma solidity >=0.7.0 <0.9.0;

contract VoteVerifier {
    // Scalar field size
    uint256 constant r    = 21888242871839275222246405745257275088548364400416034343698204186575808495617;
    // Base field size
    uint256 constant q   = 21888242871839275222246405745257275088696311157297823662689037894645226208583;

    // Verification Key data
    uint256 constant alphax  = 16428432848801857252194528405604668803277877773566238944394625302971855135431;
    uint256 constant alphay  = 16846502678714586896801519656441059708016666274385668027902869494772365009666;
    uint256 constant betax1  = 3182164110458002340215786955198810119980427837186618912744689678939861918171;
    uint256 constant betax2  = 16348171800823588416173124589066524623406261996681292662100840445103873053252;
    uint256 constant betay1  = 4920802715848186258981584729175884379674325733638798907835771393452862684714;
    uint256 constant betay2  = 19687132236965066906216944365591810874384658708175106803089633851114028275753;
    uint256 constant gammax1 = 11559732032986387107991004021392285783925812861821192530917403151452391805634;
    uint256 constant gammax2 = 10857046999023057135944570762232829481370756359578518086990519993285655852781;
    uint256 constant gammay1 = 4082367875863433681332203403145435568316851327593401208105741076214120093531;
    uint256 constant gammay2 = 8495653923123431417604973247489272438418190587263600148770280649306958101930;
    uint256 constant deltax1 = 9398366250978841312868671423484784485891266979291735592085187670321732597593;
    uint256 constant deltax2 = 11517367214715704321658778365764700181034869781666461272750496773923373590118;
    uint256 constant deltay1 = 19246248385661203568866062520485949405802925740636803407832463218413539348423;
    uint256 constant deltay2 = 17347456147899653014247498272064191106145803646671964765688809608690004434110;

    
    uint256 constant IC0x = 11261047093253737717676950052262336013615371718463408770286836731454754420245;
    uint256 constant IC0y = 19802103447621988702221972087521161049459409285446003431217594156970653512883;
    
    uint256 constant IC1x = 18512408287425000933971101089323544399945382046751407743347842013180305951589;
    uint256 constant IC1y = 7301715891521694360703017801060664604709669241974630422529238733458934876716;
    
    uint256 constant IC2x = 18615517190930288935191256787071282479242844240094972521679102283538519249427;
    uint256 constant IC2y = 133156961875834709853117901426371638359176480981232534798845663865784025854;
    
    uint256 constant IC3x = 12350409422135502172044606863992160251115801251357000709988938942571824145138;
    uint256 constant IC3y = 7216032470158134590363385000661909915726651434779426701722362229192353878657;
    
    uint256 constant IC4x = 8670947044738466584974932868315107234407556068289719978466322124877793239725;
    uint256 constant IC4y = 12140403513408792789096127209670033702460910640710775969551712675346475249956;
    
    uint256 constant IC5x = 1517472294813934069755795617379025259678626422826478087600773511877455358620;
    uint256 constant IC5y = 12171624869358627970158732927292863167807743295193759665756295634468125807202;
    
    uint256 constant IC6x = 21200184851215243781059067323534419286800703673902618490557991887385296860250;
    uint256 constant IC6y = 5070064517543320992577294211288297405309530542486718807589180383605294368686;
    
    uint256 constant IC7x = 46726373729757344681748020056320272671858230873895548149209968426888410474;
    uint256 constant IC7y = 3260437352710217902179916172968289604343262128009561686348026432339307112170;
    
    uint256 constant IC8x = 10261646543014231011434842649455439064122218613750781087554448901492586054236;
    uint256 constant IC8y = 7589224031519708207599513046986724920195001312383207639654348533734077051735;
    
    uint256 constant IC9x = 15647927274816280100081353275020112253804002056093656441686360317636922115348;
    uint256 constant IC9y = 18753817705500518948943663667779485342271557279167499955039532115519832151205;
    
    uint256 constant IC10x = 6706437915356812005612849949301533840080349422554161911349262142519060352675;
    uint256 constant IC10y = 15580021315155238024328922979866470580402305240022610568180434574808493745942;
    
    uint256 constant IC11x = 15661843703092330053973933376076352958928387816019672364674187663692014762171;
    uint256 constant IC11y = 12114321981812333021747762155794151601753748485978618114222082966399955062138;
    
    uint256 constant IC12x = 21375585122032053729682157549071755271143424796788366516241811922974110700931;
    uint256 constant IC12y = 21388587416228096142074355670038219417720874069843289527163242287624909179420;
    
    uint256 constant IC13x = 12460268293087336943820108984869127497085505732280223003845766102988548616758;
    uint256 constant IC13y = 16778765536848489925196703216036827563471287004137728178430162243122171782769;
    
    uint256 constant IC14x = 6999327685894486250388705344058568775889292049692198127812195174777442764563;
    uint256 constant IC14y = 494188072045048489333565343586041714849361583745638963384539453385931634549;
    
    uint256 constant IC15x = 7110558201716451365716782261727348580716329293821873746605857411073531168641;
    uint256 constant IC15y = 11698529659355839038376539744918556096960052584330751347439098731983986501288;
    
    uint256 constant IC16x = 14908752698793194159813033269653978590466744032875441916247963170835362793481;
    uint256 constant IC16y = 15531368606076816331617426905011156086147554239377722353089501110261858567135;
    
    uint256 constant IC17x = 653101082007706635263971566271423244493308839746076162300938388132040475558;
    uint256 constant IC17y = 3471764878548135800022359582182445678952461003520220750795777536070646485569;
    
    uint256 constant IC18x = 17638980871608448948294362447316932306300041040794384713126400547738946410706;
    uint256 constant IC18y = 15206163250672270675664401212295655064335619525933453364851046419900909346381;
    
    uint256 constant IC19x = 529351398568830789387989088951842137534810921548960201789902864430071915692;
    uint256 constant IC19y = 4332370577398505653111205460378079246902971983980947211334810500137017289585;
    
    uint256 constant IC20x = 21869710362705063564430091318934846793661942035024757320127402145043215274300;
    uint256 constant IC20y = 11140032556895965423450610392587726127544625069824735301697053026203775412653;
    
    uint256 constant IC21x = 15571622746695188638747584596799744106743373084439059772472462936324584582891;
    uint256 constant IC21y = 21262545749639089921871250864603828728480031499188351240912727013312060335334;
    
    uint256 constant IC22x = 8769687430420056576982842485785659872031540591286507665614606133920932527196;
    uint256 constant IC22y = 7394457804124736396031898108383592435948003485699743285888777449279627733178;
    
    uint256 constant IC23x = 11953799795701082777997066525090752084927691994626409222233783461489298728523;
    uint256 constant IC23y = 21734342026602425296519057462393726565673398809399800896306487582007089414830;
    
    uint256 constant IC24x = 814153520034372002646630427448480030671753119412066528013702254340450798802;
    uint256 constant IC24y = 3128717964666269956463624710681493721010118871826695129727951836092440276699;
    
    uint256 constant IC25x = 14632183012366914157564373946553627904412158669360149005416530741570444913045;
    uint256 constant IC25y = 5608084131056396150918345784247904697016635302038674499280321478169216210019;
    
    uint256 constant IC26x = 21460147129654900505142878475434935952499365584384323560673796169954939484130;
    uint256 constant IC26y = 15245016445526776200041945035952526264970617165584973399620873356069314820438;
    
    uint256 constant IC27x = 16438533512363137929419199744471100373411905168213989212741857867420639303651;
    uint256 constant IC27y = 15418981028270121125658629981175585332903063052215044749755859923359144339004;
    
    uint256 constant IC28x = 334336181497594555351877057054154625317630456869686668640575746298037090408;
    uint256 constant IC28y = 12304475557641201728072922753274635974698342397374463648298779626699455270108;
    
    uint256 constant IC29x = 2099877916320743758229934069191284371193513128071789822447337676823580551184;
    uint256 constant IC29y = 4144316375049308101336908674081527316725482502886451511857439530276093765138;
    
    uint256 constant IC30x = 12116661289382202622121672124391967563330399097763745326652187159141960586381;
    uint256 constant IC30y = 15733863259528793379488372796591394658128125936497507952137212055921359222337;
    
    uint256 constant IC31x = 7254060712599202152087431511485067780121763057979590084562796190673681874573;
    uint256 constant IC31y = 13199164306165014040107595265485631137884695077437562917806367921654133814487;
    
    uint256 constant IC32x = 19084295821063625184466785719101004828058718357283057439023251710381053961906;
    uint256 constant IC32y = 18880195229157324068120910567380008880263918686257845365540644579433457415693;
    
    uint256 constant IC33x = 21663306808506032042523120338443867367566937960786974389439733941201589041421;
    uint256 constant IC33y = 14265963921169473628959279666876778827039671846405189309582948204190154525286;
    
    uint256 constant IC34x = 2935645598647768372977862529935191683315277403824907522618626715569874780217;
    uint256 constant IC34y = 10060578553125075741322986698831504156105037136996601200378169347445404665709;
    
    uint256 constant IC35x = 3352279242127001106758731214709484032579804356528811787263522612232979200667;
    uint256 constant IC35y = 15760127158977407635468046865853070446435125448501944553947789002948196803341;
    
    uint256 constant IC36x = 11460285434264575891452258739846114166978615208845118274246904492316871747694;
    uint256 constant IC36y = 10122656280631166079508047391378807719786815793080618469018970263409624119411;
    
    uint256 constant IC37x = 14964119641311006610557352397163167188422708183992420480611096359930007257832;
    uint256 constant IC37y = 3229050290967770042106746583120580537066565245157523676754836973698984915645;
    
    uint256 constant IC38x = 7951222190894040639691857531621426592769636016486857039956492837550620637347;
    uint256 constant IC38y = 10187227511206416175260082091295857930069878334049976182462609844499966468296;
    
    uint256 constant IC39x = 17166471267119120898403858265144583801824474126192308761339658178044623378917;
    uint256 constant IC39y = 7407462541911583423737192026478845163432448983934728543696962263867461192289;
    
    uint256 constant IC40x = 10180583689831581854263967720172224866544871122311477896094229953895803466493;
    uint256 constant IC40y = 5617333749616172193096123763245510836469319202273301011790902363380170500766;
    
    uint256 constant IC41x = 21787333458894022759190462474914793263923378645508417627433322099014913281192;
    uint256 constant IC41y = 746566705795306382346394257971209817768405006808983885254253238901050753194;
    
    uint256 constant IC42x = 9356809852957632564307193942762373527128093569525591237548694331084128012406;
    uint256 constant IC42y = 16785490832640672959923452563061807239343756937398942129466453172027684187994;
    
    uint256 constant IC43x = 16710952589124240824847020177794944759654749968142417329236530891715932576920;
    uint256 constant IC43y = 12783983013401714455428896519534593549683775855214756434733264439702146070939;
    
    uint256 constant IC44x = 17258840979380424515304365354274291020396689504204449516301599789158352824099;
    uint256 constant IC44y = 10984311411525354188374638776387668192944825001483973726309104100576236458474;
    
    uint256 constant IC45x = 19173416769598623725142156652782234900162016233556564416115706379655581102012;
    uint256 constant IC45y = 2422043723909515104598041809104195334001794593914487526516831683797253011321;
    
    uint256 constant IC46x = 21054800736684729283991957054649864311138346794668723612970422809704087652893;
    uint256 constant IC46y = 2767807280669635626405141681783667312545076416585411898039525344737338291805;
    
 
    // Memory data
    uint16 constant pVk = 0;
    uint16 constant pPairing = 128;

    uint16 constant pLastMem = 896;

    function verifyProof(uint[2] calldata _pA, uint[2][2] calldata _pB, uint[2] calldata _pC, uint[46] calldata _pubSignals) public view returns (bool) {
        assembly {
            function checkField(v) {
                if iszero(lt(v, r)) {
                    mstore(0, 0)
                    return(0, 0x20)
                }
            }
            
            // G1 function to multiply a G1 value(x,y) to value in an address
            function g1_mulAccC(pR, x, y, s) {
                let success
                let mIn := mload(0x40)
                mstore(mIn, x)
                mstore(add(mIn, 32), y)
                mstore(add(mIn, 64), s)

                success := staticcall(sub(gas(), 2000), 7, mIn, 96, mIn, 64)

                if iszero(success) {
                    mstore(0, 0)
                    return(0, 0x20)
                }

                mstore(add(mIn, 64), mload(pR))
                mstore(add(mIn, 96), mload(add(pR, 32)))

                success := staticcall(sub(gas(), 2000), 6, mIn, 128, pR, 64)

                if iszero(success) {
                    mstore(0, 0)
                    return(0, 0x20)
                }
            }

            function checkPairing(pA, pB, pC, pubSignals, pMem) -> isOk {
                let _pPairing := add(pMem, pPairing)
                let _pVk := add(pMem, pVk)

                mstore(_pVk, IC0x)
                mstore(add(_pVk, 32), IC0y)

                // Compute the linear combination vk_x
                
                g1_mulAccC(_pVk, IC1x, IC1y, calldataload(add(pubSignals, 0)))
                
                g1_mulAccC(_pVk, IC2x, IC2y, calldataload(add(pubSignals, 32)))
                
                g1_mulAccC(_pVk, IC3x, IC3y, calldataload(add(pubSignals, 64)))
                
                g1_mulAccC(_pVk, IC4x, IC4y, calldataload(add(pubSignals, 96)))
                
                g1_mulAccC(_pVk, IC5x, IC5y, calldataload(add(pubSignals, 128)))
                
                g1_mulAccC(_pVk, IC6x, IC6y, calldataload(add(pubSignals, 160)))
                
                g1_mulAccC(_pVk, IC7x, IC7y, calldataload(add(pubSignals, 192)))
                
                g1_mulAccC(_pVk, IC8x, IC8y, calldataload(add(pubSignals, 224)))
                
                g1_mulAccC(_pVk, IC9x, IC9y, calldataload(add(pubSignals, 256)))
                
                g1_mulAccC(_pVk, IC10x, IC10y, calldataload(add(pubSignals, 288)))
                
                g1_mulAccC(_pVk, IC11x, IC11y, calldataload(add(pubSignals, 320)))
                
                g1_mulAccC(_pVk, IC12x, IC12y, calldataload(add(pubSignals, 352)))
                
                g1_mulAccC(_pVk, IC13x, IC13y, calldataload(add(pubSignals, 384)))
                
                g1_mulAccC(_pVk, IC14x, IC14y, calldataload(add(pubSignals, 416)))
                
                g1_mulAccC(_pVk, IC15x, IC15y, calldataload(add(pubSignals, 448)))
                
                g1_mulAccC(_pVk, IC16x, IC16y, calldataload(add(pubSignals, 480)))
                
                g1_mulAccC(_pVk, IC17x, IC17y, calldataload(add(pubSignals, 512)))
                
                g1_mulAccC(_pVk, IC18x, IC18y, calldataload(add(pubSignals, 544)))
                
                g1_mulAccC(_pVk, IC19x, IC19y, calldataload(add(pubSignals, 576)))
                
                g1_mulAccC(_pVk, IC20x, IC20y, calldataload(add(pubSignals, 608)))
                
                g1_mulAccC(_pVk, IC21x, IC21y, calldataload(add(pubSignals, 640)))
                
                g1_mulAccC(_pVk, IC22x, IC22y, calldataload(add(pubSignals, 672)))
                
                g1_mulAccC(_pVk, IC23x, IC23y, calldataload(add(pubSignals, 704)))
                
                g1_mulAccC(_pVk, IC24x, IC24y, calldataload(add(pubSignals, 736)))
                
                g1_mulAccC(_pVk, IC25x, IC25y, calldataload(add(pubSignals, 768)))
                
                g1_mulAccC(_pVk, IC26x, IC26y, calldataload(add(pubSignals, 800)))
                
                g1_mulAccC(_pVk, IC27x, IC27y, calldataload(add(pubSignals, 832)))
                
                g1_mulAccC(_pVk, IC28x, IC28y, calldataload(add(pubSignals, 864)))
                
                g1_mulAccC(_pVk, IC29x, IC29y, calldataload(add(pubSignals, 896)))
                
                g1_mulAccC(_pVk, IC30x, IC30y, calldataload(add(pubSignals, 928)))
                
                g1_mulAccC(_pVk, IC31x, IC31y, calldataload(add(pubSignals, 960)))
                
                g1_mulAccC(_pVk, IC32x, IC32y, calldataload(add(pubSignals, 992)))
                
                g1_mulAccC(_pVk, IC33x, IC33y, calldataload(add(pubSignals, 1024)))
                
                g1_mulAccC(_pVk, IC34x, IC34y, calldataload(add(pubSignals, 1056)))
                
                g1_mulAccC(_pVk, IC35x, IC35y, calldataload(add(pubSignals, 1088)))
                
                g1_mulAccC(_pVk, IC36x, IC36y, calldataload(add(pubSignals, 1120)))
                
                g1_mulAccC(_pVk, IC37x, IC37y, calldataload(add(pubSignals, 1152)))
                
                g1_mulAccC(_pVk, IC38x, IC38y, calldataload(add(pubSignals, 1184)))
                
                g1_mulAccC(_pVk, IC39x, IC39y, calldataload(add(pubSignals, 1216)))
                
                g1_mulAccC(_pVk, IC40x, IC40y, calldataload(add(pubSignals, 1248)))
                
                g1_mulAccC(_pVk, IC41x, IC41y, calldataload(add(pubSignals, 1280)))
                
                g1_mulAccC(_pVk, IC42x, IC42y, calldataload(add(pubSignals, 1312)))
                
                g1_mulAccC(_pVk, IC43x, IC43y, calldataload(add(pubSignals, 1344)))
                
                g1_mulAccC(_pVk, IC44x, IC44y, calldataload(add(pubSignals, 1376)))
                
                g1_mulAccC(_pVk, IC45x, IC45y, calldataload(add(pubSignals, 1408)))
                
                g1_mulAccC(_pVk, IC46x, IC46y, calldataload(add(pubSignals, 1440)))
                

                // -A
                mstore(_pPairing, calldataload(pA))
                mstore(add(_pPairing, 32), mod(sub(q, calldataload(add(pA, 32))), q))

                // B
                mstore(add(_pPairing, 64), calldataload(pB))
                mstore(add(_pPairing, 96), calldataload(add(pB, 32)))
                mstore(add(_pPairing, 128), calldataload(add(pB, 64)))
                mstore(add(_pPairing, 160), calldataload(add(pB, 96)))

                // alpha1
                mstore(add(_pPairing, 192), alphax)
                mstore(add(_pPairing, 224), alphay)

                // beta2
                mstore(add(_pPairing, 256), betax1)
                mstore(add(_pPairing, 288), betax2)
                mstore(add(_pPairing, 320), betay1)
                mstore(add(_pPairing, 352), betay2)

                // vk_x
                mstore(add(_pPairing, 384), mload(add(pMem, pVk)))
                mstore(add(_pPairing, 416), mload(add(pMem, add(pVk, 32))))


                // gamma2
                mstore(add(_pPairing, 448), gammax1)
                mstore(add(_pPairing, 480), gammax2)
                mstore(add(_pPairing, 512), gammay1)
                mstore(add(_pPairing, 544), gammay2)

                // C
                mstore(add(_pPairing, 576), calldataload(pC))
                mstore(add(_pPairing, 608), calldataload(add(pC, 32)))

                // delta2
                mstore(add(_pPairing, 640), deltax1)
                mstore(add(_pPairing, 672), deltax2)
                mstore(add(_pPairing, 704), deltay1)
                mstore(add(_pPairing, 736), deltay2)


                let success := staticcall(sub(gas(), 2000), 8, _pPairing, 768, _pPairing, 0x20)

                isOk := and(success, mload(_pPairing))
            }

            let pMem := mload(0x40)
            mstore(0x40, add(pMem, pLastMem))

            // Validate that all evaluations ∈ F
            
            checkField(calldataload(add(_pubSignals, 0)))
            
            checkField(calldataload(add(_pubSignals, 32)))
            
            checkField(calldataload(add(_pubSignals, 64)))
            
            checkField(calldataload(add(_pubSignals, 96)))
            
            checkField(calldataload(add(_pubSignals, 128)))
            
            checkField(calldataload(add(_pubSignals, 160)))
            
            checkField(calldataload(add(_pubSignals, 192)))
            
            checkField(calldataload(add(_pubSignals, 224)))
            
            checkField(calldataload(add(_pubSignals, 256)))
            
            checkField(calldataload(add(_pubSignals, 288)))
            
            checkField(calldataload(add(_pubSignals, 320)))
            
            checkField(calldataload(add(_pubSignals, 352)))
            
            checkField(calldataload(add(_pubSignals, 384)))
            
            checkField(calldataload(add(_pubSignals, 416)))
            
            checkField(calldataload(add(_pubSignals, 448)))
            
            checkField(calldataload(add(_pubSignals, 480)))
            
            checkField(calldataload(add(_pubSignals, 512)))
            
            checkField(calldataload(add(_pubSignals, 544)))
            
            checkField(calldataload(add(_pubSignals, 576)))
            
            checkField(calldataload(add(_pubSignals, 608)))
            
            checkField(calldataload(add(_pubSignals, 640)))
            
            checkField(calldataload(add(_pubSignals, 672)))
            
            checkField(calldataload(add(_pubSignals, 704)))
            
            checkField(calldataload(add(_pubSignals, 736)))
            
            checkField(calldataload(add(_pubSignals, 768)))
            
            checkField(calldataload(add(_pubSignals, 800)))
            
            checkField(calldataload(add(_pubSignals, 832)))
            
            checkField(calldataload(add(_pubSignals, 864)))
            
            checkField(calldataload(add(_pubSignals, 896)))
            
            checkField(calldataload(add(_pubSignals, 928)))
            
            checkField(calldataload(add(_pubSignals, 960)))
            
            checkField(calldataload(add(_pubSignals, 992)))
            
            checkField(calldataload(add(_pubSignals, 1024)))
            
            checkField(calldataload(add(_pubSignals, 1056)))
            
            checkField(calldataload(add(_pubSignals, 1088)))
            
            checkField(calldataload(add(_pubSignals, 1120)))
            
            checkField(calldataload(add(_pubSignals, 1152)))
            
            checkField(calldataload(add(_pubSignals, 1184)))
            
            checkField(calldataload(add(_pubSignals, 1216)))
            
            checkField(calldataload(add(_pubSignals, 1248)))
            
            checkField(calldataload(add(_pubSignals, 1280)))
            
            checkField(calldataload(add(_pubSignals, 1312)))
            
            checkField(calldataload(add(_pubSignals, 1344)))
            
            checkField(calldataload(add(_pubSignals, 1376)))
            
            checkField(calldataload(add(_pubSignals, 1408)))
            
            checkField(calldataload(add(_pubSignals, 1440)))
            

            // Validate all evaluations
            let isValid := checkPairing(_pA, _pB, _pC, _pubSignals, pMem)

            mstore(0, isValid)
             return(0, 0x20)
         }
     }
 }
